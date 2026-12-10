// Gameplay metadata copied from the existing Angular character catalog.
// Passive effects remain inactive on the server until combat integration.
export const CHARACTER_RULES = [
  {
    id: "aether",
    nome: "Aether",
    classe: "EXPLORADOR ESTELAR",
    weapon: "Bússola estelar",
    passive: {
      name: "Rota desconhecida",
      kind: "speed",
      percent: 8,
    },
  },
  {
    id: "selene",
    nome: "Selene",
    classe: "ORÁCULO LUNAR",
    weapon: "Cetro lunar",
    passive: {
      name: "Sonhos da lua",
      kind: "regen",
      percent: 12,
    },
  },
  {
    id: "kael",
    nome: "Kael",
    classe: "GUARDIÃO SOLAR",
    weapon: "Espada solar",
    passive: {
      name: "Última luz",
      kind: "defense",
      percent: 10,
    },
  },
  {
    id: "vesper",
    nome: "Vesper",
    classe: "CAÇADORA NEBULAR",
    weapon: "Arco nebular",
    passive: {
      name: "Trilha silenciosa",
      kind: "dodge",
      percent: 12,
    },
  },
  {
    id: "chrona",
    nome: "Chrona",
    classe: "ARQUITETA DO TEMPO",
    weapon: "Relógio arcano",
    passive: {
      name: "Segundo precioso",
      kind: "regen",
      percent: 10,
    },
  },
  {
    id: "lumi",
    nome: "Lumi",
    classe: "ANDROIDE DAS ESTRELAS",
    weapon: "Emissor de luz",
    passive: {
      name: "Circuito de cuidado",
      kind: "heal",
      percent: 12,
    },
  },
  {
    id: "ravi",
    nome: "Ravi",
    classe: "ENGENHEIRO DE METEOROS",
    weapon: "Chave meteórica",
    passive: {
      name: "Engenharia eficiente",
      kind: "dash",
      percent: 12,
    },
  },
  {
    id: "iris",
    nome: "Íris",
    classe: "BOTÂNICA DE NEBULOSAS",
    weapon: "Cajado de sementes",
    passive: {
      name: "Jardim vivo",
      kind: "heal",
      percent: 15,
    },
  },
  {
    id: "nox",
    nome: "Nox",
    classe: "GUARDIÃO DAS SOMBRAS",
    weapon: "Adagas sombrias",
    passive: {
      name: "Sombra protetora",
      kind: "dodge",
      percent: 15,
    },
  },
  {
    id: "atlas",
    nome: "Atlas",
    classe: "CAPITÃO DAS CONSTELAÇÕES",
    weapon: "Sabre das constelações",
    passive: {
      name: "Capitão resiliente",
      kind: "defense",
      percent: 8,
    },
  },
  {
    id: "altair",
    nome: "Altair",
    classe: "MENSAGEIRO DE COMETAS",
    weapon: "Lâmina de cometa",
    passive: {
      name: "Correio celeste",
      kind: "speed",
      percent: 10,
    },
  },
  {
    id: "draven",
    nome: "Draven",
    classe: "CAVALEIRO DO ECLIPSE",
    weapon: "Espada do eclipse",
    passive: {
      name: "Compaixão do eclipse",
      kind: "defense",
      percent: 12,
    },
  },
  {
    id: "sagan",
    nome: "Sagan",
    classe: "ASTRÔNOMO ERRANTE",
    weapon: "Luneta de quasar",
    passive: {
      name: "Cálculo preciso",
      kind: "regen",
      percent: 15,
    },
  },
  {
    id: "cygni",
    nome: "Cygni",
    classe: "DUELISTA DA MARÉ",
    weapon: "Lâminas de maré",
    passive: {
      name: "Ritmo da maré",
      kind: "dodge",
      percent: 10,
    },
  },
  {
    id: "keiron",
    nome: "Keiron",
    classe: "ARTÍFICE DE GRAVIDADE",
    weapon: "Âncora gravitacional",
    passive: {
      name: "Contrapeso",
      kind: "defense",
      percent: 9,
    },
  },
  {
    id: "lyss",
    nome: "Lyss",
    classe: "CAVALEIRA DA PRIMEIRA LUZ",
    weapon: "Espada da primeira luz",
    passive: {
      name: "Farol protetor",
      kind: "defense",
      percent: 11,
    },
  },
  {
    id: "nyra",
    nome: "Nyra",
    classe: "TECELÃ DO VAZIO",
    weapon: "Fuso do vazio",
    passive: {
      name: "Trama do vazio",
      kind: "regen",
      percent: 13,
    },
  },
  {
    id: "elowen",
    nome: "Elowen",
    classe: "ALQUIMISTA DE NEBULOSAS",
    weapon: "Frasco nebular",
    passive: {
      name: "Receita lunar",
      kind: "heal",
      percent: 18,
    },
  },
  {
    id: "calypso",
    nome: "Calypso",
    classe: "NAVEGADORA DAS MARÉS",
    weapon: "Tridente das marés",
    passive: {
      name: "Corrente marítima",
      kind: "dash",
      percent: 15,
    },
  },
  {
    id: "maelis",
    nome: "Maelis",
    classe: "CANTORA DOS PULSARES",
    weapon: "Lira de pulsares",
    passive: {
      name: "Ritmo dos pulsares",
      kind: "regen",
      percent: 14,
    },
  },
] as const;
