import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { Connection, Types } from 'mongoose';
import { Item, ItemDocument } from './item.schema';
import { STARTER_ITEMS } from './item-catalog';
import { Save, SaveDocument } from '../accounts/save.schema';
import { Inventory, InventoryDocument } from './inventory.schema';

// Shared by login and the legacy initialize endpoint. Existing quantities,
// including zero, are never reset. All missing starter rows are created together.
export async function ensureStarterInventory(db: Connection, saveId: Types.ObjectId, userId: string) {
  const items = db.model<ItemDocument>(Item.name);
  const inventory = db.model<InventoryDocument>(Inventory.name);
  const saves = db.model<SaveDocument>(Save.name);
  await Promise.all([items.init(), inventory.init()]);
  const indexes = await inventory.listIndexes();
  if (!indexes.some(i => i.unique === true && !i.sparse && !i.partialFilterExpression &&
    (!i.collation || i.collation.locale === 'simple') && JSON.stringify(i.key) === JSON.stringify({save_id:1,item_id:1}))) {
    throw new ServiceUnavailableException('Starter inventory storage is not ready.');
  }
  // Serialize two concurrent initializations by conditionally writing the save
  // inside the transaction. Once the flag is set, no starter item is granted again.
  await db.transaction(async session => {
    const owner = {_id:saveId,user_id:new Types.ObjectId(userId),slot:'main'};
    const save = await saves.findOne(owner).session(session).exec();
    if (!save) throw new ConflictException('Save changed.');
    if (save.starter_inventory_initialized) return;
    const changed = await saves.updateOne({...owner,starter_inventory_initialized:{$ne:true}},
      {$set:{starter_inventory_initialized:true}}, {session,runValidators:true}).exec();
    if (changed.matchedCount !== 1) throw new ConflictException('Starter inventory changed. Retry.');
    for (const starter of STARTER_ITEMS) {
      const item = await items.findOne({code:starter.code}).session(session).exec();
      if (!item) throw new ServiceUnavailableException('Starter item not found.');
      await inventory.updateOne({save_id:saveId,item_id:item._id},
        {$setOnInsert:{quantity:starter.quantity}}, {session,upsert:true,runValidators:true}).exec();
    }
  });
}
