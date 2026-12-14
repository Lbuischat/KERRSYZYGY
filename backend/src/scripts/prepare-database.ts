// Explicit database maintenance, never an HTTP endpoint. Dry run by default.
// No drop, delete, syncIndexes, balance reset or import of local browser saves.
import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { createConnection, Schema } from 'mongoose';
import { databaseOptions, testMode, TEST_DATABASE } from '../core/test-environment';
import { User, UserSchema } from '../modules/accounts/user.schema';
import { Save, SaveSchema } from '../modules/accounts/save.schema';
import { Item, ItemSchema } from '../modules/inventory/item.schema';
import { Inventory, InventorySchema } from '../modules/inventory/inventory.schema';
import { Purchase, PurchaseSchema } from '../modules/purchases/purchase.schema';
import { Artifact, ArtifactSchema } from '../modules/inventory/artifact.schema';
import { Character, CharacterSchema, PlayerCharacter, PlayerCharacterSchema } from '../modules/characters/character.schema';
import { PlayerQuest, PlayerQuestSchema } from '../modules/quests/playerquest.schema';
import { QuestTemplate, QuestTemplateSchema } from '../modules/quests/quest.schema';
import { ITEM_CATALOG } from '../modules/inventory/item-catalog';
import { VILLAGE_ITEM_CATALOG } from '../modules/inventory/village-item-catalog';
import { CHARACTER_RULES } from '../modules/characters/character-rules';
import { characterDefinition } from '../modules/characters/character-catalog.service';
import { DAILY_TEMPLATES, DAILY_REWARDS } from '../modules/quests/daily-rules';

const definitions: { name: string; schema: Schema }[] = [
  {name:User.name,schema:UserSchema}, {name:Save.name,schema:SaveSchema},
  {name:Item.name,schema:ItemSchema}, {name:Inventory.name,schema:InventorySchema},
  {name:Purchase.name,schema:PurchaseSchema}, {name:Artifact.name,schema:ArtifactSchema},
  {name:Character.name,schema:CharacterSchema}, {name:PlayerCharacter.name,schema:PlayerCharacterSchema},
  {name:PlayerQuest.name,schema:PlayerQuestSchema}, {name:QuestTemplate.name,schema:QuestTemplateSchema},
];
const catalog = {
  [Item.name]: [...ITEM_CATALOG,...VILLAGE_ITEM_CATALOG],
  [Character.name]: CHARACTER_RULES.map(characterDefinition),
  [QuestTemplate.name]: DAILY_TEMPLATES.map(([id,name,description,difficulty])=>({
    code:`daily-${id}`,name,description,type:'daily',difficulty,
    reward_xp:DAILY_REWARDS[difficulty].xp,reward_coins:DAILY_REWARDS[difficulty].credits,
    reward_shop_xp:DAILY_REWARDS[difficulty].shopXp,
  })),
};
const same = (a: unknown,b: unknown) => JSON.stringify(a) === JSON.stringify(b);

async function main() {
  if (process.argv.length > 3 || (process.argv[2] !== undefined && process.argv[2] !== '--apply')) throw new Error('Use no argument (audit) or --apply.');
  const apply = process.argv[2] === '--apply';
  if (existsSync('.env')) process.loadEnvFile('.env');
  const config = {get<T=string>(key:string): T|undefined {return process.env[key] as T|undefined;}};
  const expected = testMode(config) ? TEST_DATABASE : 'kerrsyzygy';
  const options = databaseOptions(config);
  if (!options.uri) throw new Error('Missing database configuration.');
  const db = createConnection(options.uri, {dbName:options.dbName,autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:10000});
  try {
    await db.asPromise();
    if (db.name !== expected) throw new Error('Unexpected database. No changes made.');
    console.log(`${apply?'APPLY':'AUDIT (read-only)'}: ${db.name}`);
    const models = new Map(definitions.map(d=>[d.name,db.model(d.name,d.schema)]));
    let names = new Set((await db.db!.listCollections({}, {nameOnly:true}).toArray()).map(c=>c.name));
    // Run index preparation before touching catalog or links. Incompatible existing
    // indexes must be handled manually, never dropped automatically.
    if (apply) {
      for (const model of models.values()) {
        if (!names.has(model.collection.name)) {
          await model.createCollection();
          names.add(model.collection.name);
        }
        await model.createIndexes();
      }
      for (const [name,rows] of Object.entries(catalog)) {
        const model = models.get(name)!;
        for (const row of rows) await model.updateOne({code:row.code},{$set:row},{upsert:true,runValidators:true}).exec();
      }
    }
    let issues = 0;
    for (const d of definitions) {
      const model=models.get(d.name)!;
      const collection=model.collection.name;
      if (!names.has(collection)) { console.log(`${collection}: missing collection`); issues++; continue; }
      const indexes = await model.listIndexes();
      let missing=0;
      for (const [keys,opts] of d.schema.indexes()) {
        const actual=indexes.find(i=>same(i.key,keys) && !!i.unique===!!opts.unique && !!i.sparse===!!opts.sparse &&
          same(i.partialFilterExpression,opts.partialFilterExpression) && (!i.collation || i.collation.locale==='simple'));
        if (!actual) {console.log(`  Missing/incompatible index ${collection} ${JSON.stringify(keys)}`);missing++;}
      }
      const count=await model.countDocuments().exec();
      console.log(`${collection}: ${count} documents, ${missing} index issues`);
      issues+=missing;
      const rows=catalog[d.name as keyof typeof catalog];
      if(rows) {
        const present=await model.countDocuments({code:{$in:rows.map(r=>r.code)}}).exec();
        if (present!==rows.length) {console.log(`  Catalogue ${present}/${rows.length}`);issues++;}
      }
    }
    const saves=models.get(Save.name)!;
    const users=models.get(User.name)!;
    const links=models.get(PlayerCharacter.name)!;
    const chars=models.get(Character.name)!;
    // Only selected characters from existing saves; do not mark start complete,
    // grant items, alter a level or infer a character from a display name.
    if ([saves,links,chars].every(m=>names.has(m.collection.name))) {
      const eligible=await saves.find({slot:'main','profile.characterCreated':true,'profile.characterName':{$in:CHARACTER_RULES.map(r=>r.id)}})
        .select('_id profile.characterName').lean().exec();
      let linked=0,missing=0,conflicts=0;
      for (const save of eligible) {
        const code=(save as {profile?:{characterName?:string}}).profile?.characterName;
        const character=await chars.findOne({code}).select('_id').lean().exec();
        if(!character){missing++;continue;}
        const key={save_id:save._id,slot:'selected'};
        const link=await links.findOne(key).lean().exec();
        if(link){if(String(link.character_id)===String(character._id))linked++;else conflicts++;continue;}
        if(apply) {
          await links.updateOne(key,{$setOnInsert:{...key,character_id:character._id,selected_at:new Date()}},{upsert:true,runValidators:true}).exec();
          const saved=await links.findOne(key).lean().exec();
          if(String(saved?.character_id)===String(character._id))linked++;else conflicts++;
        }else missing++;
      }
      console.log(`Selected character links: ${linked}/${eligible.length}, missing ${missing}, conflicts ${conflicts}`);
      issues+=missing+conflicts;
    }
    if ([users,saves].every(m=>names.has(m.collection.name))) {
      const withoutSave=await users.aggregate([{$lookup:{from:saves.collection.name,localField:'_id',foreignField:'user_id',as:'saves'}},{$match:{saves:{$not:{$elemMatch:{slot:'main'}}}}},{$count:'count'}]);
      console.log(`Accounts without a main save: ${withoutSave[0]?.count??0} (initialized on login)`);
    }
    console.log(issues?`Database preparation has ${issues} unresolved checks.`:'Schema, index and catalogue presence checks passed.');
    if(issues)process.exitCode=1;
  } finally {await db.close();}
}
main().catch((error:unknown)=>{
  // Avoid dumping errors containing connection strings or document data.
  const code=(error as {code?:unknown})?.code;
  console.error(`Database preparation stopped${typeof code==='number'?` (MongoDB code ${code})`:''}. Check network, selected database, existing indexes and configuration. No records or indexes are deleted by this script.`);
  process.exitCode=1;
});
