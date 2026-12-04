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
    "skin": "#e9b9a2",
    "hair": "#dddbe5",
    "armor": "#273d57",
    "cape": "#203447",
    "personalidade": "Curioso, leal e teimoso.",
    "movimento": "Passos ágeis, capa oscilando",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.42,
      "lift": 2.4,
      "tilt": 2,
      "sway": 1,
      "squash": 0.98
    },
    "weapon": "Bússola estelar",
    "passive": {
      "name": "Rota desconhecida",
      "kind": "speed",
      "percent": 8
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
    "skin": "#98634b",
    "hair": "#332836",
    "armor": "#25253e",
    "cape": "#40304a",
    "personalidade": "Reservada, observadora e gentil.",
    "movimento": "Deslize lunar, quase flutuante",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.72,
      "lift": 2.8,
      "tilt": 0,
      "sway": 0.3,
      "squash": 1.0
    },
    "weapon": "Cetro lunar",
    "passive": {
      "name": "Sonhos da lua",
      "kind": "regen",
      "percent": 12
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
    "skin": "#c58b70",
    "hair": "#a63f37",
    "armor": "#30282e",
    "cape": "#4b242c",
    "personalidade": "Protetor, impaciente e generoso.",
    "movimento": "Passada pesada e firme",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.52,
      "lift": 1.3,
      "tilt": 1,
      "sway": 0.5,
      "squash": 0.94
    },
    "weapon": "Espada solar",
    "passive": {
      "name": "Última luz",
      "kind": "defense",
      "percent": 10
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
    "skin": "#98c2c1",
    "hair": "#d8e7eb",
    "armor": "#203b42",
    "cape": "#24494c",
    "personalidade": "Sarcástica, independente e atenta.",
    "movimento": "Corrida baixa, inclinada",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.32,
      "lift": 2.0,
      "tilt": 5,
      "sway": 1.5,
      "squash": 0.97
    },
    "weapon": "Arco nebular",
    "passive": {
      "name": "Trilha silenciosa",
      "kind": "dodge",
      "percent": 12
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
    "skin": "#c09a8c",
    "hair": "#c5b0bb",
    "armor": "#353044",
    "cape": "#61316f",
    "personalidade": "Metódica, distraída e bem-humorada.",
    "movimento": "Cadência entrecortada, como relógio",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.57,
      "lift": 1.8,
      "tilt": 3,
      "sway": 0.2,
      "squash": 0.95
    },
    "weapon": "Relógio arcano",
    "passive": {
      "name": "Segundo precioso",
      "kind": "regen",
      "percent": 10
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
    "skin": "#f3d4d1",
    "hair": "#e2e1ed",
    "armor": "#252738",
    "cape": "#38384b",
    "personalidade": "Curiosa, literal e afetuosa.",
    "movimento": "Flutuação mecânica, pulsos suaves",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.66,
      "lift": 3.2,
      "tilt": 0,
      "sway": 0.6,
      "squash": 1.0
    },
    "weapon": "Emissor de luz",
    "passive": {
      "name": "Circuito de cuidado",
      "kind": "heal",
      "percent": 12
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
    "skin": "#c88957",
    "hair": "#3d3031",
    "armor": "#4a3a2d",
    "cape": "#ce792b",
    "personalidade": "Inventivo, brincalhão e inquieto.",
    "movimento": "Passos saltitantes de oficina",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.39,
      "lift": 3.0,
      "tilt": 4,
      "sway": 1.2,
      "squash": 0.96
    },
    "weapon": "Chave meteórica",
    "passive": {
      "name": "Engenharia eficiente",
      "kind": "dash",
      "percent": 12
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
    "skin": "#f0c1b7",
    "hair": "#df829e",
    "armor": "#3b6a53",
    "cape": "#c5e5bd",
    "personalidade": "Paciente, corajosa e curiosa.",
    "movimento": "Passo delicado, balanço de folhas",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.55,
      "lift": 1.9,
      "tilt": 2,
      "sway": 0.8,
      "squash": 0.99
    },
    "weapon": "Cajado de sementes",
    "passive": {
      "name": "Jardim vivo",
      "kind": "heal",
      "percent": 15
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
    "skin": "#c7a1a2",
    "hair": "#24283e",
    "armor": "#303247",
    "cape": "#b9b9d3",
    "personalidade": "Discreto, irônico e fiel.",
    "movimento": "Deslize furtivo, quase sem balanço",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.46,
      "lift": 0.8,
      "tilt": 3,
      "sway": 0.2,
      "squash": 1.0
    },
    "weapon": "Adagas sombrias",
    "passive": {
      "name": "Sombra protetora",
      "kind": "dodge",
      "percent": 15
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
    "skin": "#815342",
    "hair": "#e0c7b9",
    "armor": "#2e3647",
    "cape": "#7e512e",
    "personalidade": "Carismático, supersticioso e obstinado.",
    "movimento": "Marcha confiante, balanço de capitão",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.49,
      "lift": 1.7,
      "tilt": 4,
      "sway": 1.3,
      "squash": 0.96
    },
    "weapon": "Sabre das constelações",
    "passive": {
      "name": "Capitão resiliente",
      "kind": "defense",
      "percent": 8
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
    "skin": "#e2b49f",
    "hair": "#25354f",
    "armor": "#283d58",
    "cape": "#314c6e",
    "personalidade": "Impulsivo, curioso e otimista.",
    "movimento": "Saltos curtos de mensageiro",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.34,
      "lift": 3.4,
      "tilt": 5,
      "sway": 1.1,
      "squash": 0.96
    },
    "weapon": "Lâmina de cometa",
    "passive": {
      "name": "Correio celeste",
      "kind": "speed",
      "percent": 10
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
    "skin": "#e5b2aa",
    "hair": "#e2dce7",
    "armor": "#392934",
    "cape": "#5c323e",
    "personalidade": "Sério, leal e desajeitado com elogios.",
    "movimento": "Cadência lenta, impacto pesado",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.6,
      "lift": 1.1,
      "tilt": 2,
      "sway": 0.4,
      "squash": 0.92
    },
    "weapon": "Espada do eclipse",
    "passive": {
      "name": "Compaixão do eclipse",
      "kind": "defense",
      "percent": 12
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
    "skin": "#8b5535",
    "hair": "#302821",
    "armor": "#67422b",
    "cape": "#453128",
    "personalidade": "Entusiasmado, meticuloso e esquecido.",
    "movimento": "Passos medidos, pausa entre passos",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.64,
      "lift": 1.4,
      "tilt": 1,
      "sway": 0.6,
      "squash": 0.98
    },
    "weapon": "Luneta de quasar",
    "passive": {
      "name": "Cálculo preciso",
      "kind": "regen",
      "percent": 15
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
    "skin": "#e4bfd6",
    "hair": "#7771c0",
    "armor": "#26384f",
    "cape": "#536fbc",
    "personalidade": "Competitivo, brincalhão e cuidadoso.",
    "movimento": "Passos laterais ritmados",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.36,
      "lift": 2.5,
      "tilt": 6,
      "sway": 1.8,
      "squash": 0.97
    },
    "weapon": "Lâminas de maré",
    "passive": {
      "name": "Ritmo da maré",
      "kind": "dodge",
      "percent": 10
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
    "skin": "#bc987d",
    "hair": "#e0d0c6",
    "armor": "#2b2932",
    "cape": "#3d3038",
    "personalidade": "Prático, calmo e afetuoso.",
    "movimento": "Passo mecânico com leve compressão",
    "aparencia": "masculina",
    "motion": {
      "duration": 0.48,
      "lift": 1.2,
      "tilt": 2,
      "sway": 0.7,
      "squash": 0.91
    },
    "weapon": "Âncora gravitacional",
    "passive": {
      "name": "Contrapeso",
      "kind": "defense",
      "percent": 9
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
    "skin": "#e7bfd7",
    "hair": "#9563c8",
    "armor": "#3e2a59",
    "cape": "#65417c",
    "personalidade": "Elegante, determinada e protetora.",
    "movimento": "Passada elegante, capa leve",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.51,
      "lift": 2.1,
      "tilt": 2,
      "sway": 0.5,
      "squash": 0.98
    },
    "weapon": "Espada da primeira luz",
    "passive": {
      "name": "Farol protetor",
      "kind": "defense",
      "percent": 11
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
    "skin": "#c9b1b0",
    "hair": "#1b555e",
    "armor": "#293b43",
    "cape": "#1b5a63",
    "personalidade": "Enigmática, espirituosa e observadora.",
    "movimento": "Deslize etéreo com inclinação",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.69,
      "lift": 3.0,
      "tilt": 4,
      "sway": 0.4,
      "squash": 1.0
    },
    "weapon": "Fuso do vazio",
    "passive": {
      "name": "Trama do vazio",
      "kind": "regen",
      "percent": 13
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
    "skin": "#b98250",
    "hair": "#f0c394",
    "armor": "#3c5b39",
    "cape": "#728554",
    "personalidade": "Bem-humorada, paciente e experimental.",
    "movimento": "Passos leves e saltitantes",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.45,
      "lift": 2.7,
      "tilt": 3,
      "sway": 1.3,
      "squash": 0.98
    },
    "weapon": "Frasco nebular",
    "passive": {
      "name": "Receita lunar",
      "kind": "heal",
      "percent": 18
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
    "skin": "#a16b58",
    "hair": "#4d7ec0",
    "armor": "#375d8c",
    "cape": "#385b9d",
    "personalidade": "Livre, brincalhona e solidária.",
    "movimento": "Balanço de marinheira",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.56,
      "lift": 1.6,
      "tilt": 6,
      "sway": 1.6,
      "squash": 0.99
    },
    "weapon": "Tridente das marés",
    "passive": {
      "name": "Corrente marítima",
      "kind": "dash",
      "percent": 15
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
    "skin": "#8a5547",
    "hair": "#35273a",
    "armor": "#673a4c",
    "cape": "#512f42",
    "personalidade": "Expressiva, gentil e perfeccionista.",
    "movimento": "Passos dançados, oscilação musical",
    "aparencia": "feminina",
    "motion": {
      "duration": 0.41,
      "lift": 2.2,
      "tilt": 7,
      "sway": 1.7,
      "squash": 0.97
    },
    "weapon": "Lira de pulsares",
    "passive": {
      "name": "Ritmo dos pulsares",
      "kind": "regen",
      "percent": 14
    }
  }
];

// Compatibilidade com as partes do jogo que ainda consultam as paletas SVG.
export const SPRITES: Record<string, SpritePalette> = {
  aether: {"skin": "#e9b9a2", "hair": "#dddbe5", "outfit": "#273d57", "dark": "#203447", "accent": "#83cde3", "cape": "#203447", "eye": "#628db3", "accessory": "explorer"},
  selene: {"skin": "#98634b", "hair": "#332836", "outfit": "#25253e", "dark": "#40304a", "accent": "#e8c182", "cape": "#40304a", "eye": "#895f64", "accessory": "oracle"},
  kael: {"skin": "#c58b70", "hair": "#a63f37", "outfit": "#30282e", "dark": "#4b242c", "accent": "#ffae55", "cape": "#4b242c", "eye": "#986048", "accessory": "guardian"},
  vesper: {"skin": "#98c2c1", "hair": "#d8e7eb", "outfit": "#203b42", "dark": "#24494c", "accent": "#69d6db", "cape": "#24494c", "eye": "#a16685", "accessory": "hunter"},
  chrona: {"skin": "#c09a8c", "hair": "#c5b0bb", "outfit": "#353044", "dark": "#61316f", "accent": "#e4ae64", "cape": "#61316f", "eye": "#a88bdc", "accessory": "chrono"},
  lumi: {"skin": "#f3d4d1", "hair": "#e2e1ed", "outfit": "#252738", "dark": "#38384b", "accent": "#a6dcf5", "cape": "#38384b", "eye": "#a16ea5", "accessory": "chrono"},
  ravi: {"skin": "#c88957", "hair": "#3d3031", "outfit": "#4a3a2d", "dark": "#ce792b", "accent": "#ffc35b", "cape": "#ce792b", "eye": "#637d63", "accessory": "explorer"},
  iris: {"skin": "#f0c1b7", "hair": "#df829e", "outfit": "#3b6a53", "dark": "#c5e5bd", "accent": "#f4dfad", "cape": "#c5e5bd", "eye": "#618b79", "accessory": "oracle"},
  nox: {"skin": "#c7a1a2", "hair": "#24283e", "outfit": "#303247", "dark": "#b9b9d3", "accent": "#b19cf6", "cape": "#b9b9d3", "eye": "#905b76", "accessory": "hunter"},
  atlas: {"skin": "#815342", "hair": "#e0c7b9", "outfit": "#2e3647", "dark": "#7e512e", "accent": "#ecc16e", "cape": "#7e512e", "eye": "#64483f", "accessory": "guardian"},
  altair: {"skin": "#e2b49f", "hair": "#25354f", "outfit": "#283d58", "dark": "#314c6e", "accent": "#d8b57d", "cape": "#314c6e", "eye": "#657d98", "accessory": "explorer"},
  draven: {"skin": "#e5b2aa", "hair": "#e2dce7", "outfit": "#392934", "dark": "#5c323e", "accent": "#d68d72", "cape": "#5c323e", "eye": "#8c6667", "accessory": "guardian"},
  sagan: {"skin": "#8b5535", "hair": "#302821", "outfit": "#67422b", "dark": "#453128", "accent": "#e9be70", "cape": "#453128", "eye": "#906241", "accessory": "chrono"},
  cygni: {"skin": "#e4bfd6", "hair": "#7771c0", "outfit": "#26384f", "dark": "#536fbc", "accent": "#a5c9fa", "cape": "#536fbc", "eye": "#6869bf", "accessory": "hunter"},
  keiron: {"skin": "#bc987d", "hair": "#e0d0c6", "outfit": "#2b2932", "dark": "#3d3038", "accent": "#d7ab6b", "cape": "#3d3038", "eye": "#496d78", "accessory": "explorer"},
  lyss: {"skin": "#e7bfd7", "hair": "#9563c8", "outfit": "#3e2a59", "dark": "#65417c", "accent": "#e8c183", "cape": "#65417c", "eye": "#9e65bb", "accessory": "guardian"},
  nyra: {"skin": "#c9b1b0", "hair": "#1b555e", "outfit": "#293b43", "dark": "#1b5a63", "accent": "#d5ab6a", "cape": "#1b5a63", "eye": "#5aa8af", "accessory": "hunter"},
  elowen: {"skin": "#b98250", "hair": "#f0c394", "outfit": "#3c5b39", "dark": "#728554", "accent": "#e9db91", "cape": "#728554", "eye": "#6e8150", "accessory": "oracle"},
  calypso: {"skin": "#a16b58", "hair": "#4d7ec0", "outfit": "#375d8c", "dark": "#385b9d", "accent": "#c4d7ee", "cape": "#385b9d", "eye": "#7ba8c6", "accessory": "explorer"},
  maelis: {"skin": "#8a5547", "hair": "#35273a", "outfit": "#673a4c", "dark": "#512f42", "accent": "#e9b76a", "cape": "#512f42", "eye": "#a37778", "accessory": "oracle"}
};

export function resolveCharacter(value: string | null | undefined): Personagem {
  let key = (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  if (key === 'shop') key = 'lumi'; // saves anteriores
  if (key === 'crona') key = 'chrona';
  return CHARACTERS.find(c => c.id === key) ?? CHARACTERS[0];
}

// Um único índice para o retrato e o sprite: evita trocar a arte entre personagens.
export function characterAtlasPosition(id: string): string {
  const index = Math.max(0, CHARACTERS.findIndex(character => character.id === id));
  return `${(index % 5) * 25}% ${Math.floor(index / 5) * 100 / 3}%`;
}

// Os bônus são derivados do personagem selecionado, sem alterar o save.
export function characterMultiplier(character: Personagem, kind: Personagem['passive']['kind']): number {
  if (character.passive.kind !== kind) return 1;
  const reduction = kind === 'defense' || kind === 'dodge' || kind === 'dash';
  return 1 + (reduction ? -1 : 1) * character.passive.percent / 100;
}

export function characterPassiveDescription(character: Personagem): string {
  const { kind, percent } = character.passive;
  switch (kind) {
    case 'speed': return `+${percent}% velocidade de movimento`;
    case 'regen': return `+${percent}% regeneração de stamina`;
    case 'defense': return `-${percent}% dano recebido`;
    case 'dodge': return `-${percent}% custo de stamina da esquiva (F)`;
    case 'dash': return `-${percent}% custo de stamina do avanço (Q)`;
    case 'heal': return `+${percent}% cura recebida`;
  }
}
