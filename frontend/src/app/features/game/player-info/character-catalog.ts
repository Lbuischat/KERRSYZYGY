import type { Personagem } from './character-portrait';

export type AccessoryKind =
  | 'explorer'
  | 'oracle'
  | 'guardian'
  | 'hunter'
  | 'chrono';

export interface SpritePalette {
  skin: string;
  hair: string;
  outfit: string;
  dark: string;
  accent: string;
  cape: string;
  eye: string;
  accessory: AccessoryKind;
}

export const CHARACTERS: Personagem[] = [
  {
    "id": "aether",
    "nome": "Aether",
    "classe": "EXPLORADOR ESTELAR",
    "frase": "Nenhum mapa mostra todos os caminhos.",
    "descricao": "Aether cresceu desenhando mapas de rotas que ninguém via. Quando sua nave perdeu o rumo perto de Kerr, guardou o mapa incompleto do piloto e prometeu descobrir o que havia além dele. Em Aster, cada caminho novo é uma promessa cumprida.",
    "estilo": "Exploração",
    "tema": "Cósmico",
    "kind": "explorer",
    "colour": "#80d9ff",
    "skin": "#b87959",
    "hair": "#192237",
    "armor": "#26435e",
    "cape": "#132d40",
    "personalidade": "Curioso, leal e teimoso.",
    "movimento": "Passos ágeis, capa oscilando",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.42,
      "lift": 2.4,
      "tilt": 2,
      "sway": 1,
      "squash": 0.98
    }
  },
  {
    "id": "selene",
    "nome": "Selene",
    "classe": "ORÁCULO LUNAR",
    "frase": "A lua guarda histórias que o sol não vê.",
    "descricao": "Selene nasceu numa estação onde a lua artificial nunca se apagava. Descobriu que os sonhos dos moradores formavam constelações. Viaja para registrar as memórias antes que desapareçam, mantendo um diário sob o travesseiro.",
    "estilo": "Magia",
    "tema": "Lunar",
    "kind": "oracle",
    "colour": "#bda6ff",
    "skin": "#d9a889",
    "hair": "#e2d9f3",
    "armor": "#44406e",
    "cape": "#29234f",
    "personalidade": "Reservada, observadora e gentil.",
    "movimento": "Deslize lunar, quase flutuante",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.72,
      "lift": 2.8,
      "tilt": 0,
      "sway": 0.3,
      "squash": 1.0
    }
  },
  {
    "id": "kael",
    "nome": "Kael",
    "classe": "GUARDIÃO SOLAR",
    "frase": "Minha coragem será a última luz a se apagar.",
    "descricao": "Kael era aprendiz de um sentinela solar. Quando uma tempestade destruiu o farol da estação, escolheu evacuar as famílias em vez de salvar a armadura. Hoje protege viajantes que não conseguem se defender.",
    "estilo": "Defesa",
    "tema": "Solar",
    "kind": "guardian",
    "colour": "#ffd078",
    "skin": "#915c48",
    "hair": "#292027",
    "armor": "#6e453e",
    "cape": "#4b252d",
    "personalidade": "Protetor, impaciente e generoso.",
    "movimento": "Passada pesada e firme",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.52,
      "lift": 1.3,
      "tilt": 1,
      "sway": 0.5,
      "squash": 0.94
    }
  },
  {
    "id": "vesper",
    "nome": "Vesper",
    "classe": "CAÇADORA NEBULAR",
    "frase": "O silêncio também aponta a direção.",
    "descricao": "Vesper aprendeu a seguir trilhas de poeira luminosa depois que seu grupo desapareceu em uma nebulosa. Nunca abandona um rastro sem deixar uma marca para os próximos viajantes. Seu sonho é desenhar uma rota de volta para casa.",
    "estilo": "Agilidade",
    "tema": "Nebulosa",
    "kind": "hunter",
    "colour": "#71e1c6",
    "skin": "#684234",
    "hair": "#a25568",
    "armor": "#24505a",
    "cape": "#15343d",
    "personalidade": "Sarcástica, independente e atenta.",
    "movimento": "Corrida baixa, inclinada",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.32,
      "lift": 2.0,
      "tilt": 5,
      "sway": 1.5,
      "squash": 0.97
    }
  },
  {
    "id": "chrona",
    "nome": "Chrona",
    "classe": "ARQUITETA DO TEMPO",
    "frase": "Cada segundo pode mudar um universo.",
    "descricao": "Chrona encontrou um relógio que lembrava o futuro, mas esquecia o passado. Tenta reconstruir seus dias perdidos anotando pequenos acontecimentos. Descobriu que nem todo minuto precisa ser perfeito.",
    "estilo": "Estratégia",
    "tema": "Tempo",
    "kind": "chrono",
    "colour": "#f29ac8",
    "skin": "#c28b72",
    "hair": "#c5cede",
    "armor": "#483b6d",
    "cape": "#302448",
    "personalidade": "Metódica, distraída e bem-humorada.",
    "movimento": "Cadência entrecortada, como relógio",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.57,
      "lift": 1.8,
      "tilt": 3,
      "sway": 0.2,
      "squash": 0.95
    }
  },
  {
    "id": "lumi",
    "nome": "Lumi",
    "classe": "ANDROIDE DAS ESTRELAS",
    "frase": "Até uma máquina pode aprender a sonhar.",
    "descricao": "Lumi foi construída para cuidar de uma estação vazia. Aprendeu a contar piadas com gravações antigas e descobriu que sentir saudade não era uma falha de sistema. Agora procura pessoas para compartilhar suas próprias memórias.",
    "estilo": "Tecnologia",
    "tema": "Neon",
    "kind": "android",
    "colour": "#69f0ed",
    "skin": "#b9dce7",
    "hair": "#476b84",
    "armor": "#244e65",
    "cape": "#0b293b",
    "personalidade": "Curiosa, literal e afetuosa.",
    "movimento": "Flutuação mecânica, pulsos suaves",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.66,
      "lift": 3.2,
      "tilt": 0,
      "sway": 0.6,
      "squash": 1.0
    }
  },
  {
    "id": "ravi",
    "nome": "Ravi",
    "classe": "ENGENHEIRO DE METEOROS",
    "frase": "Um pouco de sucata e uma grande ideia mudam tudo.",
    "descricao": "Ravi montou seu primeiro rádio com sucata de um meteorito. O aparelho captou um pedido de ajuda que ninguém mais ouvia. Desde então conserta equipamentos e coleciona peças que outros consideram inúteis.",
    "estilo": "Engenharia",
    "tema": "Industrial",
    "kind": "mechanic",
    "colour": "#ffb164",
    "skin": "#b87654",
    "hair": "#30222b",
    "armor": "#795035",
    "cape": "#4a3036",
    "personalidade": "Inventivo, brincalhão e inquieto.",
    "movimento": "Passos saltitantes de oficina",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.39,
      "lift": 3.0,
      "tilt": 4,
      "sway": 1.2,
      "squash": 0.96
    }
  },
  {
    "id": "iris",
    "nome": "Íris",
    "classe": "BOTÂNICA DE NEBULOSAS",
    "frase": "Onde tudo parece vazio, a vida encontra um caminho.",
    "descricao": "Íris cultivou uma flor em solo de uma lua sem vida. A planta reagiu às vozes dos viajantes, e ela passou a procurar sementes que guardam lembranças. Sua meta é fazer nascer um jardim onde antes só havia pedras.",
    "estilo": "Cura",
    "tema": "Natureza",
    "kind": "botanist",
    "colour": "#a2e88d",
    "skin": "#d09b76",
    "hair": "#354a37",
    "armor": "#3c6949",
    "cape": "#234b42",
    "personalidade": "Paciente, corajosa e curiosa.",
    "movimento": "Passo delicado, balanço de folhas",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.55,
      "lift": 1.9,
      "tilt": 2,
      "sway": 0.8,
      "squash": 0.99
    }
  },
  {
    "id": "nox",
    "nome": "Nox",
    "classe": "GUARDIÃO DAS SOMBRAS",
    "frase": "Nem toda escuridão é inimiga da luz.",
    "descricao": "Nox foi confundido com uma criatura do vazio por carregar uma sombra que se movia sozinha. Aprendeu a usá-la para guiar pessoas perdidas. Não procura aplausos: prefere que todos cheguem em segurança.",
    "estilo": "Furtividade",
    "tema": "Eclipse",
    "kind": "shadow",
    "colour": "#a995ff",
    "skin": "#88624e",
    "hair": "#15182a",
    "armor": "#302a51",
    "cape": "#15152d",
    "personalidade": "Discreto, irônico e fiel.",
    "movimento": "Deslize furtivo, quase sem balanço",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.46,
      "lift": 0.8,
      "tilt": 3,
      "sway": 0.2,
      "squash": 1.0
    }
  },
  {
    "id": "atlas",
    "nome": "Atlas",
    "classe": "CAPITÃO DAS CONSTELAÇÕES",
    "frase": "O universo é grande demais para ficar parado.",
    "descricao": "Atlas perdeu seu navio ao seguir uma carta celeste falsa. Sobreviveu com a tripulação e trocou o tesouro por um abrigo. Agora reúne histórias de viajantes para construir um mapa que ninguém possa falsificar.",
    "estilo": "Liderança",
    "tema": "Aventura",
    "kind": "captain",
    "colour": "#efca73",
    "skin": "#7f533e",
    "hair": "#3a2731",
    "armor": "#385071",
    "cape": "#5b2944",
    "personalidade": "Carismático, supersticioso e obstinado.",
    "movimento": "Marcha confiante, balanço de capitão",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.49,
      "lift": 1.7,
      "tilt": 4,
      "sway": 1.3,
      "squash": 0.96
    }
  },
  {
    "id": "altair",
    "nome": "Altair",
    "classe": "MENSAGEIRO DE COMETAS",
    "frase": "O vento não pergunta de onde você veio.",
    "descricao": "Altair entregava cartas entre estações distantes até encontrar uma mensagem endereçada a si mesmo, escrita por alguém que ainda não conhecia. Segue os rastros de cometas para descobrir quem a enviou.",
    "estilo": "Exploração",
    "tema": "Cometas",
    "kind": "explorer",
    "colour": "#80e7d8",
    "skin": "#b67e61",
    "hair": "#614a36",
    "armor": "#314d62",
    "cape": "#223748",
    "personalidade": "Impulsivo, curioso e otimista.",
    "movimento": "Saltos curtos de mensageiro",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.34,
      "lift": 3.4,
      "tilt": 5,
      "sway": 1.1,
      "squash": 0.96
    }
  },
  {
    "id": "draven",
    "nome": "Draven",
    "classe": "CAVALEIRO DO ECLIPSE",
    "frase": "Não preciso vencer sozinho.",
    "descricao": "Draven guardava um portão que só se abria durante eclipses. Um dia deixou um inimigo ferido passar e descobriu que a compaixão podia ser mais poderosa que a espada. Carrega a chave do portão até hoje.",
    "estilo": "Defesa",
    "tema": "Eclipse",
    "kind": "guardian",
    "colour": "#ec9c87",
    "skin": "#895b47",
    "hair": "#482c3c",
    "armor": "#343142",
    "cape": "#232331",
    "personalidade": "Sério, leal e desajeitado com elogios.",
    "movimento": "Cadência lenta, impacto pesado",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.6,
      "lift": 1.1,
      "tilt": 2,
      "sway": 0.4,
      "squash": 0.92
    }
  },
  {
    "id": "sagan",
    "nome": "Sagan",
    "classe": "ASTRÔNOMO ERRANTE",
    "frase": "O impossível só precisa de outra pergunta.",
    "descricao": "Sagan construiu um observatório dentro de um asteroide. Quando o céu observado deixou de corresponder aos seus cálculos, desceu a Aster com uma luneta e um caderno de perguntas. Nunca viaja sem um lápis extra.",
    "estilo": "Estratégia",
    "tema": "Quasares",
    "kind": "chrono",
    "colour": "#e7cf83",
    "skin": "#94654e",
    "hair": "#d6c7ab",
    "armor": "#354763",
    "cape": "#243041",
    "personalidade": "Entusiasmado, meticuloso e esquecido.",
    "movimento": "Passos medidos, pausa entre passos",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.64,
      "lift": 1.4,
      "tilt": 1,
      "sway": 0.6,
      "squash": 0.98
    }
  },
  {
    "id": "cygni",
    "nome": "Cygni",
    "classe": "DUELISTA DA MARÉ",
    "frase": "Todo golpe tem seu ritmo.",
    "descricao": "Cygni dançava em festivais de uma cidade submersa. Transformou a dança em técnica de duelo para proteger os palcos de criaturas do rio. Treina ao som de melodias que só ele conhece.",
    "estilo": "Agilidade",
    "tema": "Marés",
    "kind": "hunter",
    "colour": "#6fbbff",
    "skin": "#c89577",
    "hair": "#24385a",
    "armor": "#315773",
    "cape": "#243347",
    "personalidade": "Competitivo, brincalhão e cuidadoso.",
    "movimento": "Passos laterais ritmados",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.36,
      "lift": 2.5,
      "tilt": 6,
      "sway": 1.8,
      "squash": 0.97
    }
  },
  {
    "id": "keiron",
    "nome": "Keiron",
    "classe": "ARTÍFICE DE GRAVIDADE",
    "frase": "Uma ferramenta certa muda a trajetória.",
    "descricao": "Keiron fabricava âncoras para naves e descobriu uma liga que parecia desafiar o peso. Veio estudar a pedra de Órion, levando um pequeno contrapeso que o lembra de manter os pés no chão.",
    "estilo": "Engenharia",
    "tema": "Gravidade",
    "kind": "mechanic",
    "colour": "#eab579",
    "skin": "#71483b",
    "hair": "#101e27",
    "armor": "#5a514b",
    "cape": "#30333c",
    "personalidade": "Prático, calmo e afetuoso.",
    "movimento": "Passo mecânico com leve compressão",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.48,
      "lift": 1.2,
      "tilt": 2,
      "sway": 0.7,
      "squash": 0.91
    }
  },
  {
    "id": "lyss",
    "nome": "Lyss",
    "classe": "CAVALEIRA DA PRIMEIRA LUZ",
    "frase": "A coragem também pode ser delicada.",
    "descricao": "Lyss guardou o último farol de um reino congelado enquanto seus habitantes migravam. Quando a luz voltou, ela recusou a coroa e partiu em busca de lugares que ainda precisavam de esperança.",
    "estilo": "Defesa",
    "tema": "Estrelas massivas",
    "kind": "guardian",
    "colour": "#f6cce0",
    "skin": "#c08a71",
    "hair": "#5b3c56",
    "armor": "#6b526e",
    "cape": "#3c314f",
    "personalidade": "Elegante, determinada e protetora.",
    "movimento": "Passada elegante, capa leve",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.51,
      "lift": 2.1,
      "tilt": 2,
      "sway": 0.5,
      "squash": 0.98
    }
  },
  {
    "id": "nyra",
    "nome": "Nyra",
    "classe": "TECELÃ DO VAZIO",
    "frase": "O vazio também é tecido de possibilidades.",
    "descricao": "Nyra ouvia ruídos onde outros ouviam silêncio. Aprendeu a bordar padrões de estrelas em mantos que guardavam essas vozes. Busca o Portal de Kerr para descobrir a origem de uma canção incompleta.",
    "estilo": "Magia",
    "tema": "Singularidade",
    "kind": "shadow",
    "colour": "#c9a6ff",
    "skin": "#806052",
    "hair": "#211a33",
    "armor": "#45305f",
    "cape": "#251c3c",
    "personalidade": "Enigmática, espirituosa e observadora.",
    "movimento": "Deslize etéreo com inclinação",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.69,
      "lift": 3.0,
      "tilt": 4,
      "sway": 0.4,
      "squash": 1.0
    }
  },
  {
    "id": "elowen",
    "nome": "Elowen",
    "classe": "ALQUIMISTA DE NEBULOSAS",
    "frase": "Até o erro pode virar uma receita.",
    "descricao": "Elowen aprendeu alquimia observando a fermentação das frutas de uma lua verde. Depois de transformar acidentalmente uma sopa em uma nuvem, resolveu viajar para estudar ingredientes em Aster.",
    "estilo": "Cura",
    "tema": "Nebulosas",
    "kind": "botanist",
    "colour": "#c9ed9c",
    "skin": "#a36c50",
    "hair": "#d89a72",
    "armor": "#4e6a56",
    "cape": "#344d43",
    "personalidade": "Bem-humorada, paciente e experimental.",
    "movimento": "Passos leves e saltitantes",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.45,
      "lift": 2.7,
      "tilt": 3,
      "sway": 1.3,
      "squash": 0.98
    }
  },
  {
    "id": "calypso",
    "nome": "Calypso",
    "classe": "NAVEGADORA DAS MARÉS",
    "frase": "Quando o mapa acaba, começo a ouvir.",
    "descricao": "Calypso navegava correntes de água entre fragmentos de luas. Salvou uma tripulação seguindo o canto de uma criatura marinha em vez dos instrumentos. Em Aster, procura a origem do Rio Partido.",
    "estilo": "Exploração",
    "tema": "Oceanos",
    "kind": "captain",
    "colour": "#76d8e7",
    "skin": "#845644",
    "hair": "#35456b",
    "armor": "#364e68",
    "cape": "#2a3149",
    "personalidade": "Livre, brincalhona e solidária.",
    "movimento": "Balanço de marinheira",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.56,
      "lift": 1.6,
      "tilt": 6,
      "sway": 1.6,
      "squash": 0.99
    }
  },
  {
    "id": "maelis",
    "nome": "Maelis",
    "classe": "CANTORA DOS PULSARES",
    "frase": "Uma pausa também faz parte da música.",
    "descricao": "Maelis compunha melodias a partir dos sinais de pulsares. Quando perdeu a voz durante uma viagem, descobriu que podia conduzir uma orquestra pelo movimento. Agora registra as pequenas canções de Aster.",
    "estilo": "Ritmo",
    "tema": "Pulsares",
    "kind": "oracle",
    "colour": "#f2b9a2",
    "skin": "#d8a887",
    "hair": "#98586d",
    "armor": "#65465d",
    "cape": "#42304d",
    "personalidade": "Expressiva, gentil e perfeccionista.",
    "movimento": "Passos dançados, oscilação musical",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.41,
      "lift": 2.2,
      "tilt": 7,
      "sway": 1.7,
      "squash": 0.97
    }
  }
];

export const SPRITES: Record<string, SpritePalette> = {

  aether: {
    skin: '#b87959',
    hair: '#192237',
    outfit: '#26435e',
    dark: '#132d40',
    accent: '#80d9ff',
    cape: '#142d40',
    eye: '#1d1830',
    accessory: 'explorer'
  },

  selene: {
    skin: '#d9a889',
    hair: '#e2d9f3',
    outfit: '#44406e',
    dark: '#29234f',
    accent: '#bda6ff',
    cape: '#29234f',
    eye: '#343054',
    accessory: 'oracle'
  },

  kael: {
    skin: '#915c48',
    hair: '#292027',
    outfit: '#6e453e',
    dark: '#4b252d',
    accent: '#ffd078',
    cape: '#4b252d',
    eye: '#211823',
    accessory: 'guardian'
  },

  vesper: {
    skin: '#684234',
    hair: '#a25568',
    outfit: '#24505a',
    dark: '#15343d',
    accent: '#71e1c6',
    cape: '#15343d',
    eye: '#0b2428',
    accessory: 'hunter'
  },

  chrona: {
    skin: '#c28b72',
    hair: '#c5cede',
    outfit: '#483b6d',
    dark: '#302448',
    accent: '#f29ac8',
    cape: '#302448',
    eye: '#312645',
    accessory: 'chrono'
  },

  lumi: {
    skin: '#b9dce7',
    hair: '#476b84',
    outfit: '#244e65',
    dark: '#0b293b',
    accent: '#69f0ed',
    cape: '#0b293b',
    eye: '#08718c',
    accessory: 'chrono'
  },

  ravi: {
    skin: '#b87654',
    hair: '#30222b',
    outfit: '#795035',
    dark: '#4a3036',
    accent: '#ffb164',
    cape: '#4a3036',
    eye: '#241a24',
    accessory: 'explorer'
  },

  iris: {
    skin: '#d09b76',
    hair: '#354a37',
    outfit: '#3c6949',
    dark: '#234b42',
    accent: '#a2e88d',
    cape: '#234b42',
    eye: '#27382b',
    accessory: 'oracle'
  },

  nox: {
    skin: '#88624e',
    hair: '#15182a',
    outfit: '#302a51',
    dark: '#15152d',
    accent: '#a995ff',
    cape: '#15152d',
    eye: '#e8dfff',
    accessory: 'hunter'
  },

  atlas: {
    skin: '#7f533e',
    hair: '#3a2731',
    outfit: '#385071',
    dark: '#5b2944',
    accent: '#efca73',
    cape: '#5b2944',
    eye: '#211823',
    accessory: 'guardian'
  },
  altair: {"skin": "#b67e61", "hair": "#614a36", "outfit": "#314d62", "dark": "#223748", "accent": "#80e7d8", "cape": "#223748", "eye": "#30263e", "accessory": "explorer"},
  draven: {"skin": "#895b47", "hair": "#482c3c", "outfit": "#343142", "dark": "#232331", "accent": "#ec9c87", "cape": "#232331", "eye": "#30263e", "accessory": "guardian"},
  sagan: {"skin": "#94654e", "hair": "#d6c7ab", "outfit": "#354763", "dark": "#243041", "accent": "#e7cf83", "cape": "#243041", "eye": "#30263e", "accessory": "chrono"},
  cygni: {"skin": "#c89577", "hair": "#24385a", "outfit": "#315773", "dark": "#243347", "accent": "#6fbbff", "cape": "#243347", "eye": "#30263e", "accessory": "hunter"},
  keiron: {"skin": "#71483b", "hair": "#101e27", "outfit": "#5a514b", "dark": "#30333c", "accent": "#eab579", "cape": "#30333c", "eye": "#30263e", "accessory": "explorer"},
  lyss: {"skin": "#c08a71", "hair": "#5b3c56", "outfit": "#6b526e", "dark": "#3c314f", "accent": "#f6cce0", "cape": "#3c314f", "eye": "#30263e", "accessory": "guardian"},
  nyra: {"skin": "#806052", "hair": "#211a33", "outfit": "#45305f", "dark": "#251c3c", "accent": "#c9a6ff", "cape": "#251c3c", "eye": "#30263e", "accessory": "hunter"},
  elowen: {"skin": "#a36c50", "hair": "#d89a72", "outfit": "#4e6a56", "dark": "#344d43", "accent": "#c9ed9c", "cape": "#344d43", "eye": "#30263e", "accessory": "oracle"},
  calypso: {"skin": "#845644", "hair": "#35456b", "outfit": "#364e68", "dark": "#2a3149", "accent": "#76d8e7", "cape": "#2a3149", "eye": "#30263e", "accessory": "explorer"},
  maelis: {"skin": "#d8a887", "hair": "#98586d", "outfit": "#65465d", "dark": "#42304d", "accent": "#f2b9a2", "cape": "#42304d", "eye": "#30263e", "accessory": "oracle"}
};

export function resolveCharacter(value: string | null | undefined): Personagem {
  let key = (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  if (key === 'shop') key = 'lumi'; // saves anteriores
  if (key === 'crona') key = 'chrona';
  return CHARACTERS.find(c => c.id === key) ?? CHARACTERS[0];
}
