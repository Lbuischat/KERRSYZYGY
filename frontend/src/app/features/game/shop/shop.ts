import { GameplayTextPipe } from '../../../services/language/gameplay-text';
import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  effect,
  untracked,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID
} from '@angular/core';
import { Router } from '@angular/router';

import { ShopCbb } from './shop-cbb';
import { PlayerService } from '../../../services/game-state/player.service';
import { InventoryService } from '../../../services/inventory/inventory.service';
import { toInventoryItem } from './shop-inventory.adapter';
import { SHOP_CONSUMABLES } from './consumables';
import { SHOP_EXPANSION } from './shop-expansion';
import { AccountSessionService } from '../../../services/backend/account-session.service';
import { BackendReadService } from '../../../services/backend/backend-read.service';
import { GamePersistenceService } from '../../../services/backend/game-persistence.service';
import { checkedShopReceipt, reconcileShopPurchase, sameEconomy } from '../../../services/backend/shop-cloud-reconciliation';

type ShopCategory =
  | 'recommended'
  | 'characters'
  | 'weapons'
  | 'abilities'
  | 'materials'
  | 'consumables'
  | 'wishes';

type ShopCurrency = 'credits' | 'xp';
type ShopRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
type MessageType = 'sucesso' | 'erro';

interface ShopItem {
  id: string;
  nome: string;
  descricao: string;
  icone: string;
  imagem: string;
  raridade: ShopRarity;
  preco: number;
  quantidade: number;
  categoria: ShopCategory;
  moeda: ShopCurrency;
  subcategoria?: string;
}

interface PurchaseHistoryEntry {
  id: string;
  itemId: string;
  nome: string;
  icone: string;
  quantidade: number;
  precoUnitario: number;
  total: number;
  moeda: ShopCurrency;
  data: string;
}

interface ShopSaveData {
  credits: number;
  xp: number;
  quantities: Record<string, number>;
  selectedCategory: ShopCategory;
  wishlistIds?: string[];
  history?: PurchaseHistoryEntry[];
}

@Component({
  selector: 'app-shop',
  standalone: true,
  imports: [ShopCbb, GameplayTextPipe],
  templateUrl: './shop.html',
  styleUrl: './shop.css'
})
export class Shop implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly playerService = inject(PlayerService);
  private readonly inventoryService = inject(InventoryService);

  private readonly account = inject(AccountSessionService);
  private readonly backend = inject(BackendReadService);
  private readonly persistence = inject(GamePersistenceService);
  private owner: string | null = null;
  private destroyed = false;
  cloudBusy = false;
  private get STORAGE_KEY(): string { return `game-shop-state:${this.owner ?? 'guest'}`; }
  private readonly MAX_HISTORY = 100;

  private purchaseInterval:
    ReturnType<typeof setInterval> | null = null;

  private purchaseTimeout:
    ReturnType<typeof setTimeout> | null = null;

  private readonly INITIAL_REPEAT_DELAY = 350;
  private readonly REPEAT_INTERVAL = 90;

  selectedCategory: ShopCategory = 'recommended';

  wishlistIds: string[] = [];

  historico: PurchaseHistoryEntry[] = [];
  historicoAberto = false;

  mensagem = '';
  tipoMensagem: MessageType = 'sucesso';

  // ==========================================
  // CARTEIRA DO JOGADOR
  // ==========================================

  get credits(): number {
    return this.playerService.credits();
  }

  set credits(value: number) {
    this.playerService.setCredits(value);
  }

  // XP da Loja, separado do XP do nível.
  get xp(): number {
    return this.playerService.shopXp();
  }

  set xp(value: number) {
    this.playerService.setShopXp(value);
  }

  // ==========================================
  // CATÁLOGO ORIGINAL
  // ==========================================

  boosts: ShopItem[] = [
    {
      id: 'character-exp',
      nome: 'Stellar Concentrate',
      descricao:
        'Condensed energetic matter used to accelerate a character’s development.',
      icone: '✦',
      imagem: '/assets/items/shop/character-exp.webp',
      raridade: 'uncommon',
      preco: 500,
      quantidade: 24,
      categoria: 'recommended',
      moeda: 'credits',
      subcategoria: 'character-exp'
    },
    {
      id: 'weapon-material',
      nome: 'Tungsten Alloy',
      descricao:
        'High-strength metallic alloy used in equipment enhancement.',
      icone: '◇',
      imagem: '/assets/items/shop/weapon-material.webp',
      raridade: 'common',
      preco: 350,
      quantidade: 31,
      categoria: 'recommended',
      moeda: 'credits',
      subcategoria: 'weapon-enhancement'
    },
    {
      id: 'ability-core',
      nome: 'Resonance Charge',
      descricao:
        'Stored energy capable of intensifying the response ofabilities and powers.',
      icone: '✧',
      imagem: '/assets/items/shop/ability-core.webp',
      raridade: 'rare',
      preco: 1200,
      quantidade: 8,
      categoria: 'recommended',
      moeda: 'credits',
      subcategoria: 'ability'
    },
    {
      id: 'ascension-material',
      nome: 'Collapse Matter',
      descricao:
        'Matter altered by extreme gravitational conditions, used to surpass developmental limits.',
      icone: '◆',
      imagem: '/assets/items/shop/ascension-material.webp',
      raridade: 'epic',
      preco: 800,
      quantidade: 12,
      categoria: 'recommended',
      moeda: 'credits',
      subcategoria: 'ascension'
    },
    {
      id: 'character-exp-large',
      nome: 'Refined Stellar Concentrate',
      descricao:
        'A highly concentrated form of stellar energy capable of considerably accelerating development.',
      icone: '✦',
      imagem: '/assets/items/shop/character-exp-large.webp',
      raridade: 'rare',
      preco: 1200,
      quantidade: 6,
      categoria: 'characters',
      moeda: 'credits',
      subcategoria: 'character-exp'
    },
    {
      id: 'character-ascension',
      nome: 'Collapse Residue',
      descricao:
        'Matter remaining from stellar collapse processes, used during advanced stages of development.',
      icone: '◇',
      imagem: '/assets/items/shop/character-ascension.webp',
      raridade: 'epic',
      preco: 1800,
      quantidade: 4,
      categoria: 'characters',
      moeda: 'credits',
      subcategoria: 'ascension'
    },
    {
      id: 'character-skill',
      nome: 'Neural Record',
      descricao:
        'Condensed data containing combat patterns used to enhance abilities.',
      icone: '✧',
      imagem: '/assets/items/shop/character-skill.webp',
      raridade: 'uncommon',
      preco: 950,
      quantidade: 14,
      categoria: 'characters',
      moeda: 'credits',
      subcategoria: 'talent'
    },
    {
      id: 'weapon-exp',
      nome: 'Energy Cell',
      descricao:
        'An energy unit used to increase a weapon’s capacity.',
      icone: '⌁',
      imagem: '/assets/items/shop/weapon-exp.webp',
      raridade: 'common',
      preco: 300,
      quantidade: 42,
      categoria: 'weapons',
      moeda: 'credits',
      subcategoria: 'weapon-exp'
    },
    {
      id: 'weapon-ascension',
      nome: 'Iridium Alloy',
      descricao:
        'Extremely durable metallic alloy used in the fabrication and ascension of advanced weaponry.',
      icone: '◆',
      imagem: '/assets/items/shop/weapon-ascension.webp',
      raridade: 'epic',
      preco: 1500,
      quantidade: 7,
      categoria: 'weapons',
      moeda: 'credits',
      subcategoria: 'weapon-ascension'
    },
    {
      id: 'weapon-core',
      nome: 'Resonance Matrix',
      descricao:
        'An energetic structure used to refine and stabilize aweapon’s operation.',
      icone: '✦',
      imagem: '/assets/items/shop/weapon-core.webp',
      raridade: 'legendary',
      preco: 2200,
      quantidade: 3,
      categoria: 'weapons',
      moeda: 'credits',
      subcategoria: 'refinement'
    },
    {
      id: 'ability-exp',
      nome: 'Energy Pulse',
      descricao:
        'A stabilized energetic discharge used to increase thepotency of abilities.',
      icone: '✧',
      imagem: '/assets/items/shop/ability-exp.webp',
      raridade: 'uncommon',
      preco: 700,
      quantidade: 18,
      categoria: 'abilities',
      moeda: 'credits',
      subcategoria: 'ability-exp'
    },
    {
      id: 'ability-core-rare',
      nome: 'Resonance Condensate',
      descricao:
        'Highly concentrated energy capable of producing significant alterations in the manifestation of an ability.',
      icone: '✦',
      imagem: '/assets/items/shop/ability-core-rare.webp',
      raridade: 'legendary',
      preco: 2400,
      quantidade: 2,
      categoria: 'abilities',
      moeda: 'credits',
      subcategoria: 'ability-core'
    },
    {
      id: 'basic-material',
      nome: 'Structural Alloy',
      descricao:
        'Versatile material used in the fabrication and maintenance of various types of equipment.',
      icone: '◆',
      imagem: '/assets/items/shop/basic-material.webp',
      raridade: 'common',
      preco: 250,
      quantidade: 56,
      categoria: 'materials',
      moeda: 'credits'
    },
    {
      id: 'rare-material',
      nome: 'Fusion Crystal',
      descricao:
        'Material formed under extreme conditions of temperature and pressure, used in advanced manufacturing processes.',
      icone: '◇',
      imagem: '/assets/items/shop/rare-material.webp',
      raridade: 'rare',
      preco: 900,
      quantidade: 11,
      categoria: 'materials',
      moeda: 'credits'
    },
    {
      id: 'advanced-material',
      nome: 'Degenerate Matter',
      descricao:
        'Extremely rare material originating under conditions of anomalous density and energy.',
      icone: '✦',
      imagem: '/assets/items/shop/advanced-material.webp',
      raridade: 'legendary',
      preco: 3000,
      quantidade: 2,
      categoria: 'materials',
      moeda: 'credits'
    },
    {
      id: 'energy-food',
      nome: 'High-Density Ration',
      descricao:
        'Compact food developed to provide energy during extended periods of exploration.',
      icone: '○',
      imagem: '/assets/items/shop/energy-food.webp',
      raridade: 'common',
      preco: 180,
      quantidade: 8,
      categoria: 'consumables',
      moeda: 'credits'
    },
    {
      id: 'exp-booster',
      nome: 'Metabolic Stimulant',
      descricao:
        'A compound that temporarily accelerates metabolic processes and improves the assimilation of experience.',
      icone: '✦',
      imagem: '/assets/items/shop/exp-booster.webp',
      raridade: 'rare',
      preco: 850,
      quantidade: 4,
      categoria: 'consumables',
      moeda: 'credits'
    },
    {
      id: 'wish-token',
      nome: 'Stellar Resonator',
      descricao:
        'A device capable of establishing temporary resonance with the stellar phenomenon.',
      icone: '✦',
      imagem: '/assets/items/shop/wish-token.webp',
      raridade: 'uncommon',
      preco: 160,
      quantidade: 18,
      categoria: 'recommended',
      moeda: 'credits',
      subcategoria: 'wish'
    },
    {
      id: 'wish-pack',
      nome: 'Resonator Set',
      descricao:
        'A set of resonators prepared for multiple attempts toestablish contact with the phenomenon.',
      icone: '✦',
      imagem: '/assets/items/shop/wish-pack.webp',
      raridade: 'epic',
      preco: 1500,
      quantidade: 2,
      categoria: 'recommended',
      moeda: 'credits',
      subcategoria: 'wish-pack'
    },
    ...SHOP_CONSUMABLES.map(item => ({...item})),
    ...SHOP_EXPANSION.map(item => ({...item}))
  ];

  // ==========================================
  // INICIALIZAÇÃO
  // ==========================================

  private readonly accountWatcher = effect(() => {
    const owner = this.account.accountId();
    if (owner === this.owner || this.destroyed) return;
    untracked(() => {
      this.pararAcaoContinua();
      this.owner = owner;
      this.historico = [];
      this.wishlistIds = [];
      this.selectedCategory = 'recommended';
      this.mensagem = '';
      for (const product of this.boosts) product.quantidade = 0;
      this.carregarEstado();
    });
  });

  ngOnInit(): void {
    this.owner = this.account.accountId();
    // SHOP_SHOP_VISUAL_V1 — ícones e efeitos reais visíveis na loja.
    for (const product of this.boosts) {
      const converted = toInventoryItem(product);
      product.imagem = converted.icon ?? product.imagem;
      product.descricao = converted.description;
    }

    this.carregarEstado();
    if (isPlatformBrowser(this.platformId) && this.account.getAccessToken()) {
      try {
        const pending = this.persistence.getPendingEconomy();
        if (pending?.operation === 'shop') this.mostrarMensagem(`Compra pendente: ${pending.itemCode}. Selecione o mesmo item para recuperar.`, 'erro');
      } catch { /* Do not submit or discard an unreadable operation. */ }
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.pararAcaoContinua();
  }

  // ==========================================
  // CATEGORIAS
  // ==========================================

  selecionarCategoria(category: ShopCategory): void {
    this.selectedCategory = category;
    this.limparMensagem();
    this.salvarEstado();
  }

  // ==========================================
  // ITENS VISÍVEIS
  // ==========================================

  get itensVisiveis(): ShopItem[] {

    // CORREÇÃO:
    // WISHES mostra SOMENTE os itens que
    // o jogador marcou com a estrela dourada.
    //
    // Não mostra automaticamente os produtos
    // que possuem categoria "wishes".
    if (this.selectedCategory === 'wishes') {
      return this.boosts.filter(item =>
        this.wishlistIds.includes(item.id)
      );
    }

    return this.boosts.filter(item =>
      item.categoria === this.selectedCategory
    );
  }

  // ==========================================
  // LISTA DE DESEJOS
  // ==========================================

  isWishlisted(item: ShopItem): boolean {
    return this.wishlistIds.includes(item.id);
  }

  toggleWishlist(item: ShopItem): void {

    if (this.isWishlisted(item)) {

      this.wishlistIds = this.wishlistIds.filter(
        id => id !== item.id
      );

      this.mostrarMensagem(
        `${item.nome} removido dos Wishes.`,
        'sucesso'
      );

    } else {

      this.wishlistIds = [
        ...this.wishlistIds,
        item.id
      ];

      this.mostrarMensagem(
        `✦ ${item.nome} adicionado aos Wishes!`,
        'sucesso'
      );
    }

    this.salvarEstado();
  }

  get totalWishes(): number {
    return this.wishlistIds.length;
  }

  // ==========================================
  // HISTÓRICO DE COMPRAS
  // ==========================================

  alternarHistorico(): void {
    this.historicoAberto = !this.historicoAberto;
  }

  get totalCompras(): number {
    return this.historico.reduce(
      (total, compra) =>
        total + compra.quantidade,
      0
    );
  }

  get totalCreditosGastos(): number {
    return this.historico
      .filter(compra => compra.moeda === 'credits')
      .reduce(
        (total, compra) => total + compra.total,
        0
      );
  }

  formatarData(value: string): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return 'Data desconhecida';
    }

    return date.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  private registrarCompra(item: ShopItem): void {
    const agora = new Date();
    const anterior = this.historico[0];

    // Agrupa compras seguidas do mesmo produto.
    if (
      anterior &&
      anterior.itemId === item.id &&
      anterior.moeda === item.moeda &&
      agora.getTime() -
        new Date(anterior.data).getTime() < 1500
    ) {

      this.historico = [
        {
          ...anterior,
          quantidade: anterior.quantidade + 1,
          total: anterior.total + item.preco,
          data: agora.toISOString()
        },
        ...this.historico.slice(1)
      ];

      return;
    }

    const compra: PurchaseHistoryEntry = {
      id: `${agora.getTime()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      itemId: item.id,
      nome: item.nome,
      icone: item.icone,
      quantidade: 1,
      precoUnitario: item.preco,
      total: item.preco,
      moeda: item.moeda,
      data: agora.toISOString()
    };

    this.historico = [
      compra,
      ...this.historico
    ].slice(0, this.MAX_HISTORY);
  }

  // ==========================================
  // COMPRAR PRODUTOS
  // ==========================================

  comprar(item: ShopItem): boolean {
    // Authenticated games must not fall back to local purchases on network failure.
    if (this.owner || this.account.accountId()) {
      void this.comprarNaNuvem(item);
      return false; // Do not start a rapid repeat timer while a request is in flight.
    }
    this.mostrarMensagem('Entre novamente para comprar.', 'erro');
    return false;
  }

  private localEconomy() {
    return { credits: this.credits, shopXp: this.xp, inventory: this.inventoryService.getItems() };
  }

  private async comprarNaNuvem(item: ShopItem): Promise<void> {
    if (this.cloudBusy || this.destroyed) return;
    const owner = this.owner, token = this.account.getAccessToken();
    const current = () => !this.destroyed && !!owner && !!token && this.account.accountId() === owner && this.account.getAccessToken() === token;
    if (!owner || !current()) { this.mostrarMensagem('Entre novamente para comprar.', 'erro'); return; }
    if (!navigator.locks) { this.mostrarMensagem('Compras sincronizadas indisponíveis neste navegador.', 'erro'); return; }
    this.cloudBusy = true;
    try {
      await navigator.locks.request(`kerr-economy:${owner}`, {ifAvailable:true}, async lock => {
        if (!lock || !current()) throw new Error('Outra compra está em andamento.');
        const pending = this.persistence.getPendingEconomy();
        const intent = this.persistence.prepareEconomy('shop',item.id,1);
        let raw: unknown = null;
        if (pending) {
          const result = await this.persistence.getEconomyReceipt(intent) as { receipt?: unknown };
          raw = result.receipt ?? null;
        }
        if (!current()) return;
        if (!raw) {
          const before = await this.backend.getEconomySnapshot();
          if (!current()) return;
          if (!sameEconomy(before,this.localEconomy())) throw new Error('Carteira ou inventário divergem do Atlas. Progresso preservado; compra não enviada.');
          const catalog = await this.backend.getMerchantCatalog();
          if (!current()) return;
          const offer = catalog.offers.find(o => o.merchant === 'shop' && o.itemCode === item.id);
          if (!offer || offer.price !== item.preco || offer.currency !== item.moeda) throw new Error('Preço do catálogo divergente. Compra não enviada.');
          if ((item.moeda === 'credits' ? before.wallet.credits : before.wallet.shopXp) < item.preco) throw new Error('Saldo insuficiente.');
          if (!sameEconomy(before,this.localEconomy())) throw new Error('Progresso mudou durante a consulta. Tente novamente.');
          const result = await this.persistence.submitEconomy(intent) as { purchase?: unknown };
          raw = result.purchase;
        }
        if (!current()) return;
        const receipt = checkedShopReceipt(intent,raw,item.preco,item.moeda);
        const catalog = await this.backend.getInventoryCatalog();
        if (!current()) return;
        if (!Array.isArray(catalog.items) || !catalog.items.some(row => row && row._id === receipt.item_id && row.code === intent.itemCode)) throw new Error('Comprovante não corresponde ao produto. Identificador preservado.');
        const after = await this.backend.getEconomySnapshot();
        if (!current()) return;
        const reconciliation = reconcileShopPurchase(after,this.localEconomy(),intent,receipt);
        if (reconciliation === 'conflict') throw new Error('Compra registrada; dados locais divergentes. Identificador preservado.');
        if (reconciliation === 'apply') {
          // The server has already charged the account. Apply the confirmed result once.
          this.definirSaldo(item,item.moeda === 'credits' ? after.wallet.credits : after.wallet.shopXp);
          this.inventoryService.addItem(toInventoryItem(item),intent.quantity);
        }
        if (!sameEconomy(after,this.localEconomy())) throw new Error('Não foi possível reconciliar a compra.');
        // Check disk persistence before releasing the durable retry identifier.
        const saved = JSON.parse(localStorage.getItem(this.account.storageKey('playerProfile')) ?? 'null');
        const savedInventory = JSON.parse(localStorage.getItem(this.account.storageKey('inventory-items-v2')) ?? 'null');
        if (!saved || !Array.isArray(savedInventory) || !sameEconomy(after,{credits:saved.credits,shopXp:saved.shopXp,inventory:savedInventory})) throw new Error('Compra registrada; armazenamento local não confirmado.');
        if (!this.historico.some(entry => entry.id === receipt._id)) {
          item.quantidade += intent.quantity;
          this.historico = [{id:receipt._id,itemId:item.id,nome:item.nome,icone:item.icone,quantidade:intent.quantity,precoUnitario:receipt.unit_price,total:receipt.total_price,moeda:receipt.currency,data:receipt.purchased_at},...this.historico].slice(0,this.MAX_HISTORY);
          this.salvarEstado();
        }
        this.persistence.acknowledgeEconomy(intent,receipt);
        this.mostrarMensagem(`${item.nome} adquirido.`, 'sucesso');
      });
    } catch (error) {
      if (current()) this.mostrarMensagem(error instanceof Error ? error.message : 'Compra não confirmada. Tente o mesmo item.', 'erro');
    } finally { this.cloudBusy = false; }
  }

  private executarCompra(
    item: ShopItem,
    mostrarFeedback: boolean
  ): boolean {

    // Legacy hold handler is retained but cannot bypass authenticated server purchases.
    if (this.owner || this.account.accountId()) return false;
    const saldo = this.obterSaldo(item);

    if (saldo < item.preco) {
      if (mostrarFeedback) {
        this.mostrarMensagem(
          `Saldo insuficiente para comprar ${item.nome}.`,
          'erro'
        );
      }

      return false;
    }

    // Desconta da carteira do jogador.
    this.definirSaldo(item, saldo - item.preco);

    // Atualiza o item comprado.
    item.quantidade += 1;

    // Entrega a compra ao inventário principal (quantidade de fato possuída).
    this.inventoryService.addItem(toInventoryItem(item), 1);

    // Registra a transação.
    this.registrarCompra(item);

    // Salva o estado.
    this.salvarEstado();

    if (mostrarFeedback) {
      this.mostrarMensagem(
        `${item.nome} adquirido.`,
        'sucesso'
      );
    }

    return true;
  }

  // ==========================================
  // COMPRA CONTÍNUA
  // ==========================================

  iniciarCompraContinua(item: ShopItem): void {
    this.pararAcaoContinua();

    // Primeira compra imediata.
    if (!this.comprar(item)) {
      return;
    }

    this.purchaseTimeout = setTimeout(() => {
      this.purchaseInterval = setInterval(() => {

        if (this.obterSaldo(item) < item.preco) {
          this.pararAcaoContinua();

          this.mostrarMensagem(
            `Saldo insuficiente para comprar ${item.nome}.`,
            'erro'
          );

          return;
        }

        this.comprarSilenciosamente(item);
      }, this.REPEAT_INTERVAL);

    }, this.INITIAL_REPEAT_DELAY);
  }

  pararAcaoContinua(): void {

    if (this.purchaseTimeout) {
      clearTimeout(this.purchaseTimeout);
      this.purchaseTimeout = null;
    }

    if (this.purchaseInterval) {
      clearInterval(this.purchaseInterval);
      this.purchaseInterval = null;
    }
  }

  private comprarSilenciosamente(item: ShopItem): void {

    if (!this.executarCompra(item, false)) {
      this.pararAcaoContinua();
    }
  }

  // ==========================================
  // CONTROLE DOS SALDOS
  // ==========================================

  private obterSaldo(item: ShopItem): number {
    return item.moeda === 'xp'
      ? this.xp
      : this.credits;
  }

  private definirSaldo(
    item: ShopItem,
    valor: number
  ): void {

    if (item.moeda === 'xp') {
      this.xp = valor;
    } else {
      this.credits = valor;
    }
  }

  // ==========================================
  // FEEDBACK DAS AÇÕES
  // ==========================================

  private mostrarMensagem(
    mensagem: string,
    tipo: MessageType
  ): void {

    this.mensagem = mensagem;
    this.tipoMensagem = tipo;

    setTimeout(() => {
      if (this.mensagem === mensagem) {
        this.limparMensagem();
      }
    }, 2500);
  }

  private limparMensagem(): void {
    this.mensagem = '';
  }

  // ==========================================
  // VOLTAR AO JOGO
  // ==========================================

  @HostListener('document:keydown', ['$event'])
  handleKeydown(event: KeyboardEvent): void {

    if (
      event.key !== 'Escape' &&
      event.key !== 'Esc'
    ) {
      return;
    }

    event.preventDefault();

    if (this.historicoAberto) {
      this.historicoAberto = false;
    } else {
      this.voltarParaOJogo();
    }
  }

  voltarParaOJogo(): void {
    this.pararAcaoContinua();

    void this.router.navigate(['/game']);
  }

  // ==========================================
  // SALVAR ESTADO DA LOJA
  // ==========================================

  private salvarEstado(): void {

    if (!isPlatformBrowser(this.platformId) || this.account.accountId() !== this.owner) {
      return;
    }

    const quantities: Record<string, number> = {};

    for (const item of this.boosts) {
      quantities[item.id] = item.quantidade;
    }

    const state: ShopSaveData = {
      credits: this.credits,
      xp: this.xp,
      quantities,
      selectedCategory: this.selectedCategory,
      wishlistIds: this.wishlistIds,
      history: this.historico
    };

    try {
      localStorage.setItem(
        this.STORAGE_KEY,
        JSON.stringify(state)
      );
    } catch (error) {
      console.warn(
        'Não foi possível salvar a loja.',
        error
      );
    }
  }

  // ==========================================
  // CARREGAR ESTADO DA LOJA
  // ==========================================

  private carregarEstado(): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    try {

      const raw = localStorage.getItem(
        this.STORAGE_KEY
      );

      if (!raw) {
        return;
      }

      const state = JSON.parse(raw) as
        Partial<ShopSaveData>;

      // IMPORTANTE:
      // Não carregamos credits nem xp do estado.
      // O PlayerService controla os dois saldos.

      // CARREGAR WISHES
      if (Array.isArray(state.wishlistIds)) {

        this.wishlistIds = [
          ...new Set(
            state.wishlistIds.filter(
              (id): id is string =>
                typeof id === 'string' &&
                this.boosts.some(
                  item => item.id === id
                )
            )
          )
        ];
      }

      // CARREGAR HISTÓRICO
      if (Array.isArray(state.history)) {

        this.historico = state.history
          .filter(
            (entry): entry is PurchaseHistoryEntry =>
              !!entry &&
              typeof entry.id === 'string' &&
              typeof entry.itemId === 'string' &&
              typeof entry.nome === 'string' &&
              typeof entry.icone === 'string' &&
              typeof entry.quantidade === 'number' &&
              entry.quantidade > 0 &&
              typeof entry.precoUnitario === 'number' &&
              typeof entry.total === 'number' &&
              entry.total >= 0 &&
              (
                entry.moeda === 'credits' ||
                entry.moeda === 'xp'
              ) &&
              typeof entry.data === 'string'
          )
          .slice(0, this.MAX_HISTORY);
      }

      // CARREGAR CATEGORIA
      if (
        this.isValidCategory(state.selectedCategory)
      ) {
        this.selectedCategory =
          state.selectedCategory;
      }

      // CARREGAR QUANTIDADES
      if (state.quantities) {

        for (const item of this.boosts) {

          const quantity =
            state.quantities[item.id];

          if (
            typeof quantity === 'number' &&
            Number.isFinite(quantity)
          ) {

            item.quantidade = Math.max(
              0,
              Math.floor(quantity)
            );
          }
        }
      }

    } catch (error) {

      console.warn(
        'Não foi possível carregar a loja.',
        error
      );
    }
  }

  // ==========================================
  // VALIDAR CATEGORIA
  // ==========================================

  private isValidCategory(
    value: unknown
  ): value is ShopCategory {

    return [
      'recommended',
      'characters',
      'weapons',
      'abilities',
      'materials',
      'consumables',
      'wishes'
    ].includes(value as ShopCategory);
  }
}
