import type { Language, ExistingLanguage } from './language.types';
import { generatedTranslations } from './translations.generated';

export type TranslationDictionary = {
  title: {
    remember: string;
  };

  login: {
    title: string;
    journey: string;
    or: string;
    email: string;
    password: string;
    submit: string;
    noAccount: string;
    createAccount: string;
  };

  start: {
    story: {
      beforeJourney: string;
      worldWaiting: string;
      continue: string;
    };

    gender: {
      eyebrow: string;
      title: string;
      description: string;
      continue: string;
    };

    username: {
      eyebrow: string;
      title: string;
      description: string;
      placeholder: string;
      continue: string;
    };

    pronouns: {
      eyebrow: string;
      title: string;
      description: string;
      continue: string;
    };

    birthday: {
      eyebrow: string;
      title: string;
      description: string;
      month: string;
      day: string;
      year: string;
      emailWishes: string;
      continue: string;
    };

    ready: {
      eyebrow: string;
      title: string;
      description: string;
      begin: string;
    };
  };

  language: {
    english: string;
    portuguese: string;
    spanish: string;
    french: string;
    german: string;
  };
};

const baseTranslations: Record<ExistingLanguage, TranslationDictionary> = {
  en: {
    title: {
      remember: 'REMEMBER',
    },

    login: {
      title: 'LOGIN',
      journey: 'CONTINUE YOUR JOURNEY',
      or: 'OR',
      email: 'EMAIL',
      password: 'PASSWORD',
      submit: 'LOG IN',
      noAccount: "DON'T HAVE AN ACCOUNT?",
      createAccount: 'CREATE ONE.',
    },

    start: {
      story: {
        beforeJourney: 'Before your journey begins...',
        worldWaiting: 'There is a world waiting to be discovered.',
        continue: 'Continue →',
      },
      gender: {
        eyebrow: 'YOUR JOURNEY',
        title: 'Who are you?',
        description: 'Choose how you want to be represented in your journey.',
        continue: 'Continue →',
      },
      username: {
        eyebrow: 'YOUR NAME',
        title: 'What should we call you?',
        description: 'Choose a name for your journey.',
        placeholder: 'Enter your username',
        continue: 'Continue →',
      },
      pronouns: {
        eyebrow: 'YOUR IDENTITY',
        title: 'What are your pronouns?',
        description: "Choose the pronouns you'd like us to use for you.",
        continue: 'Continue →',
      },
      birthday: {
        eyebrow: 'ONE LITTLE DETAIL',
        title: 'When is your birthday?',
        description: 'Choose your birthday.',
        month: 'Month',
        day: 'Day',
        year: 'Year',
        emailWishes: 'Receive birthday wishes & gifts by email',
        continue: 'Continue →',
      },
      ready: {
        eyebrow: 'YOUR JOURNEY BEGINS',
        title: 'Are you ready?',
        description: 'Everything is ready. Your adventure awaits.',
        begin: 'Begin Journey →',
      },
    },

    language: {
      english: 'English',
      portuguese: 'Português',
      spanish: 'Español',
      french: 'Français',
      german: 'Deutsch',
    },
  },

  pt: {
    title: {
      remember: 'LEMBRAR',
    },

    login: {
      title: 'ENTRAR',
      journey: 'CONTINUE SUA JORNADA',
      or: 'OU',
      email: 'E-MAIL',
      password: 'SENHA',
      submit: 'ENTRAR',
      noAccount: 'NÃO TEM UMA CONTA?',
      createAccount: 'CRIAR UMA.',
    },

    start: {
      story: {
        beforeJourney: 'Antes de sua jornada começar...',
        worldWaiting: 'Há um mundo esperando para ser descoberto.',
        continue: 'Continuar →',
      },
      gender: {
        eyebrow: 'SUA JORNADA',
        title: 'Quem é você?',
        description: 'Escolha como você quer ser representado em sua jornada.',
        continue: 'Continuar →',
      },
      username: {
        eyebrow: 'SEU NOME',
        title: 'Como devemos chamar você?',
        description: 'Escolha um nome para sua jornada.',
        placeholder: 'Digite seu nome de usuário',
        continue: 'Continuar →',
      },
      pronouns: {
        eyebrow: 'SUA IDENTIDADE',
        title: 'Quais são seus pronomes?',
        description: 'Escolha os pronomes que você gostaria que usássemos para você.',
        continue: 'Continuar →',
      },
      birthday: {
        eyebrow: 'UM PEQUENO DETALHE',
        title: 'Quando é o seu aniversário?',
        description: 'Escolha sua data de nascimento.',
        month: 'Mês',
        day: 'Dia',
        year: 'Ano',
        emailWishes: 'Receba felicitações e presentes de aniversário por e-mail',
        continue: 'Continuar →',
      },
      ready: {
        eyebrow: 'SUA JORNADA COMEÇA',
        title: 'Você está pronto?',
        description: 'Tudo está pronto. Sua aventura espera por você.',
        begin: 'Começar Jornada →',
      },
    },

    language: {
      english: 'Inglês',
      portuguese: 'Português',
      spanish: 'Espanhol',
      french: 'Francês',
      german: 'Alemão',
    },
  },

  es: {
    title: {
      remember: 'RECORDAR',
    },

    login: {
      title: 'INICIAR SESIÓN',
      journey: 'CONTINÚA TU VIAJE',
      or: 'O',
      email: 'CORREO ELECTRÓNICO',
      password: 'CONTRASEÑA',
      submit: 'INICIAR SESIÓN',
      noAccount: '¿NO TIENES UNA CUENTA?',
      createAccount: 'CREAR UNA.',
    },

    start: {
      story: {
        beforeJourney: 'Antes de que comience tu viaje...',
        worldWaiting: 'Hay un mundo esperando a ser descubierto.',
        continue: 'Continuar →',
      },
      gender: {
        eyebrow: 'TU VIAJE',
        title: '¿Quién eres?',
        description: 'Elige cómo quieres ser representado en tu viaje.',
        continue: 'Continuar →',
      },
      username: {
        eyebrow: 'TU NOMBRE',
        title: '¿Cómo deberíamos llamarte?',
        description: 'Elige un nombre para tu viaje.',
        placeholder: 'Introduce tu nombre de usuario',
        continue: 'Continuar →',
      },
      pronouns: {
        eyebrow: 'TU IDENTIDAD',
        title: '¿Cuáles son tus pronombres?',
        description: 'Elige los pronombres que quieres que usemos contigo.',
        continue: 'Continuar →',
      },
      birthday: {
        eyebrow: 'UN PEQUEÑO DETALLE',
        title: '¿Cuándo es tu cumpleaños?',
        description: 'Elige tu fecha de nacimiento.',
        month: 'Mes',
        day: 'Día',
        year: 'Año',
        emailWishes: 'Recibe felicitaciones y regalos de cumpleaños por correo electrónico',
        continue: 'Continuar →',
      },
      ready: {
        eyebrow: 'TU VIAJE COMIENZA',
        title: '¿Estás listo?',
        description: 'Todo está listo. Tu aventura te espera.',
        begin: 'Comenzar Viaje →',
      },
    },

    language: {
      english: 'Inglés',
      portuguese: 'Portugués',
      spanish: 'Español',
      french: 'Francés',
      german: 'Alemán',
    },
  },

  fr: {
    title: {
      remember: 'SE SOUVENIR',
    },

    login: {
      title: 'CONNEXION',
      journey: 'CONTINUEZ VOTRE VOYAGE',
      or: 'OU',
      email: 'E-MAIL',
      password: 'MOT DE PASSE',
      submit: 'SE CONNECTER',
      noAccount: 'VOUS N’AVEZ PAS DE COMPTE ?',
      createAccount: 'EN CRÉER UN.',
    },

    start: {
      story: {
        beforeJourney: 'Avant que votre voyage ne commence...',
        worldWaiting: 'Un monde attend d’être découvert.',
        continue: 'Continuer →',
      },
      gender: {
        eyebrow: 'VOTRE VOYAGE',
        title: 'Qui êtes-vous ?',
        description: 'Choisissez comment vous souhaitez être représenté(e) dans votre voyage.',
        continue: 'Continuer →',
      },
      username: {
        eyebrow: 'VOTRE NOM',
        title: 'Comment devons-nous vous appeler ?',
        description: 'Choisissez un nom pour votre voyage.',
        placeholder: 'Entrez votre nom d’utilisateur',
        continue: 'Continuer →',
      },
      pronouns: {
        eyebrow: 'VOTRE IDENTITÉ',
        title: 'Quels sont vos pronoms ?',
        description: 'Choisissez les pronoms que vous souhaitez que nous utilisions pour vous.',
        continue: 'Continuer →',
      },
      birthday: {
        eyebrow: 'UN PETIT DÉTAIL',
        title: 'Quelle est votre date d’anniversaire ?',
        description: 'Choisissez votre date de naissance.',
        month: 'Mois',
        day: 'Jour',
        year: 'Année',
        emailWishes: 'Recevez des vœux et des cadeaux d’anniversaire par e-mail',
        continue: 'Continuer →',
      },
      ready: {
        eyebrow: 'VOTRE VOYAGE COMMENCE',
        title: 'Êtes-vous prêt(e) ?',
        description: 'Tout est prêt. Votre aventure vous attend.',
        begin: 'Commencer le voyage →',
      },
    },

    language: {
      english: 'Anglais',
      portuguese: 'Portugais',
      spanish: 'Espagnol',
      french: 'Français',
      german: 'Allemand',
    },
  },

  de: {
    title: {
      remember: 'ERINNERN',
    },

    login: {
      title: 'ANMELDUNG',
      journey: 'SETZEN SIE IHRE REISE FORT',
      or: 'ODER',
      email: 'E-MAIL',
      password: 'PASSWORT',
      submit: 'ANMELDEN',
      noAccount: 'NOCH KEIN KONTO?',
      createAccount: 'KONTO ERSTELLEN.',
    },

    start: {
      story: {
        beforeJourney: 'Bevor deine Reise beginnt...',
        worldWaiting: 'Eine Welt wartet darauf, entdeckt zu werden.',
        continue: 'Weiter →',
      },
      gender: {
        eyebrow: 'DEINE REISE',
        title: 'Wer bist du?',
        description: 'Wähle, wie du auf deiner Reise dargestellt werden möchtest.',
        continue: 'Weiter →',
      },
      username: {
        eyebrow: 'DEIN NAME',
        title: 'Wie sollen wir dich nennen?',
        description: 'Wähle einen Namen für deine Reise.',
        placeholder: 'Gib deinen Benutzernamen ein',
        continue: 'Weiter →',
      },
      pronouns: {
        eyebrow: 'DEINE IDENTITÄT',
        title: 'Welche Pronomen verwendest du?',
        description: 'Wähle die Pronomen, die wir für dich verwenden sollen.',
        continue: 'Weiter →',
      },
      birthday: {
        eyebrow: 'EIN KLEINES DETAIL',
        title: 'Wann hast du Geburtstag?',
        description: 'Wähle deinen Geburtstag.',
        month: 'Monat',
        day: 'Tag',
        year: 'Jahr',
        emailWishes: 'Erhalte Geburtstagsgrüße und Geschenke per E-Mail',
        continue: 'Weiter →',
      },
      ready: {
        eyebrow: 'DEINE REISE BEGINNT',
        title: 'Bist du bereit?',
        description: 'Alles ist bereit. Dein Abenteuer erwartet dich.',
        begin: 'Reise beginnen →',
      },
    },

    language: {
      english: 'Englisch',
      portuguese: 'Portugiesisch',
      spanish: 'Spanisch',
      french: 'Französisch',
      german: 'Deutsch',
    },
  },
};

export const translations: Record<Language, TranslationDictionary> = {
  ...baseTranslations,
  ...generatedTranslations,
};


// Textos estáticos do perfil, disponíveis localmente nos dez idiomas.
export const profileTranslations = {
  "IDIOMA": {
    "pt": "IDIOMA",
    "en": "LANGUAGE",
    "es": "IDIOMA",
    "fr": "LANGUE",
    "de": "SPRACHE",
    "ja": "言語",
    "ko": "언어",
    "zh-Hans": "语言",
    "it": "LINGUA",
    "ru": "ЯЗЫК"
  },
  "Nome do jogador": {
    "pt": "Nome do jogador",
    "en": "Player name",
    "es": "Nombre del jugador",
    "fr": "Nom du joueur",
    "de": "Spielername",
    "ja": "プレイヤー名",
    "ko": "플레이어 이름",
    "zh-Hans": "玩家名称",
    "it": "Nome del giocatore",
    "ru": "Имя игрока"
  },
  "Gênero": {
    "pt": "Gênero",
    "en": "Gender",
    "es": "Género",
    "fr": "Genre",
    "de": "Geschlecht",
    "ja": "性別",
    "ko": "성별",
    "zh-Hans": "性别",
    "it": "Genere",
    "ru": "Пол"
  },
  "Pronomes": {
    "pt": "Pronomes",
    "en": "Pronouns",
    "es": "Pronombres",
    "fr": "Pronoms",
    "de": "Pronomen",
    "ja": "代名詞",
    "ko": "대명사",
    "zh-Hans": "代词",
    "it": "Pronomi",
    "ru": "Местоимения"
  },
  "Data de nascimento": {
    "pt": "Data de nascimento",
    "en": "Date of birth",
    "es": "Fecha de nacimiento",
    "fr": "Date de naissance",
    "de": "Geburtsdatum",
    "ja": "生年月日",
    "ko": "생년월일",
    "zh-Hans": "出生日期",
    "it": "Data di nascita",
    "ru": "Дата рождения"
  },
  "Biografia": {
    "pt": "Biografia",
    "en": "Biography",
    "es": "Biografía",
    "fr": "Biographie",
    "de": "Biografie",
    "ja": "自己紹介",
    "ko": "자기소개",
    "zh-Hans": "个人简介",
    "it": "Biografia",
    "ru": "Биография"
  },
  "Editar informações": {
    "pt": "Editar informações",
    "en": "Edit information",
    "es": "Editar información",
    "fr": "Modifier les informations",
    "de": "Informationen bearbeiten",
    "ja": "情報を編集",
    "ko": "정보 수정",
    "zh-Hans": "编辑信息",
    "it": "Modifica informazioni",
    "ru": "Редактировать данные"
  },
  "CANCELAR": {
    "pt": "CANCELAR",
    "en": "CANCEL",
    "es": "CANCELAR",
    "fr": "ANNULER",
    "de": "ABBRECHEN",
    "ja": "キャンセル",
    "ko": "취소",
    "zh-Hans": "取消",
    "it": "ANNULLA",
    "ru": "ОТМЕНА"
  },
  "SALVAR ALTERAÇÕES": {
    "pt": "SALVAR ALTERAÇÕES",
    "en": "SAVE CHANGES",
    "es": "GUARDAR CAMBIOS",
    "fr": "ENREGISTRER",
    "de": "ÄNDERUNGEN SPEICHERN",
    "ja": "変更を保存",
    "ko": "변경 사항 저장",
    "zh-Hans": "保存更改",
    "it": "SALVA MODIFICHE",
    "ru": "СОХРАНИТЬ ИЗМЕНЕНИЯ"
  },
  "Dossiê do viajante": {
    "pt": "Dossiê do viajante",
    "en": "Traveler dossier",
    "es": "Expediente del viajero",
    "fr": "Dossier du voyageur",
    "de": "Reisendendossier",
    "ja": "旅人の記録",
    "ko": "여행자 기록",
    "zh-Hans": "旅行者档案",
    "it": "Dossier del viaggiatore",
    "ru": "Досье путешественника"
  },
  "PERFIL ATIVO": {
    "pt": "PERFIL ATIVO",
    "en": "ACTIVE PROFILE",
    "es": "PERFIL ACTIVO",
    "fr": "PROFIL ACTIF",
    "de": "AKTIVES PROFIL",
    "ja": "有効なプロフィール",
    "ko": "활성 프로필",
    "zh-Hans": "当前档案",
    "it": "PROFILO ATTIVO",
    "ru": "АКТИВНЫЙ ПРОФИЛЬ"
  },
  "IDENTIDADE": {
    "pt": "IDENTIDADE",
    "en": "IDENTITY",
    "es": "IDENTIDAD",
    "fr": "IDENTITÉ",
    "de": "IDENTITÄT",
    "ja": "身元",
    "ko": "신원",
    "zh-Hans": "身份",
    "it": "IDENTITÀ",
    "ru": "ЛИЧНОСТЬ"
  },
  "Informações pessoais": {
    "pt": "Informações pessoais",
    "en": "Personal information",
    "es": "Información personal",
    "fr": "Informations personnelles",
    "de": "Persönliche Informationen",
    "ja": "個人情報",
    "ko": "개인 정보",
    "zh-Hans": "个人信息",
    "it": "Informazioni personali",
    "ru": "Личные данные"
  },
  "Seu registro de identidade e trajetória em Aster.": {
    "pt": "Seu registro de identidade e trajetória em Aster.",
    "en": "Your identity and journey in Aster.",
    "es": "Tu identidad y trayectoria en Aster.",
    "fr": "Votre identité et votre parcours à Aster.",
    "de": "Deine Identität und Reise in Aster.",
    "ja": "アスターでのあなたの身元と旅の記録。",
    "ko": "아스터에서의 신원과 여정 기록입니다.",
    "zh-Hans": "你在阿斯特的身份与旅程记录。",
    "it": "La tua identità e il tuo percorso ad Aster.",
    "ru": "Ваша личность и путь в Астере."
  },
  "USUÁRIO": {
    "pt": "USUÁRIO",
    "en": "USERNAME",
    "es": "USUARIO",
    "fr": "UTILISATEUR",
    "de": "BENUTZERNAME",
    "ja": "ユーザー名",
    "ko": "사용자 이름",
    "zh-Hans": "用户名",
    "it": "NOME UTENTE",
    "ru": "ИМЯ ПОЛЬЗОВАТЕЛЯ"
  },
  "GÊNERO": {
    "pt": "GÊNERO",
    "en": "GENDER",
    "es": "GÉNERO",
    "fr": "GENRE",
    "de": "GESCHLECHT",
    "ja": "性別",
    "ko": "성별",
    "zh-Hans": "性别",
    "it": "GENERE",
    "ru": "ПОЛ"
  },
  "PRONOMES": {
    "pt": "PRONOMES",
    "en": "PRONOUNS",
    "es": "PRONOMBRES",
    "fr": "PRONOMS",
    "de": "PRONOMEN",
    "ja": "代名詞",
    "ko": "대명사",
    "zh-Hans": "代词",
    "it": "PRONOMI",
    "ru": "МЕСТОИМЕНИЯ"
  },
  "NASCIMENTO": {
    "pt": "NASCIMENTO",
    "en": "BIRTH DATE",
    "es": "NACIMIENTO",
    "fr": "NAISSANCE",
    "de": "GEBURTSDATUM",
    "ja": "生年月日",
    "ko": "생년월일",
    "zh-Hans": "出生日期",
    "it": "NASCITA",
    "ru": "ДАТА РОЖДЕНИЯ"
  },
  "AVATAR ATUAL": {
    "pt": "AVATAR ATUAL",
    "en": "CURRENT AVATAR",
    "es": "AVATAR ACTUAL",
    "fr": "AVATAR ACTUEL",
    "de": "AKTUELLER AVATAR",
    "ja": "現在のアバター",
    "ko": "현재 아바타",
    "zh-Hans": "当前头像",
    "it": "AVATAR ATTUALE",
    "ru": "ТЕКУЩИЙ АВАТАР"
  },
  "Atributos e progresso": {
    "pt": "Atributos e progresso",
    "en": "Attributes and progress",
    "es": "Atributos y progreso",
    "fr": "Attributs et progression",
    "de": "Attribute und Fortschritt",
    "ja": "能力と進行状況",
    "ko": "능력치 및 진행 상황",
    "zh-Hans": "属性与进度",
    "it": "Attributi e progressi",
    "ru": "Характеристики и прогресс"
  },
  "NÍVEL": {
    "pt": "NÍVEL",
    "en": "LEVEL",
    "es": "NIVEL",
    "fr": "NIVEAU",
    "de": "STUFE",
    "ja": "レベル",
    "ko": "레벨",
    "zh-Hans": "等级",
    "it": "LIVELLO",
    "ru": "УРОВЕНЬ"
  },
  "CRÉDITOS": {
    "pt": "CRÉDITOS",
    "en": "CREDITS",
    "es": "CRÉDITOS",
    "fr": "CRÉDITS",
    "de": "CREDITS",
    "ja": "クレジット",
    "ko": "크레딧",
    "zh-Hans": "信用点",
    "it": "CREDITI",
    "ru": "КРЕДИТЫ"
  },
  "Equipamentos": {
    "pt": "Equipamentos",
    "en": "Equipment",
    "es": "Equipo",
    "fr": "Équipement",
    "de": "Ausrüstung",
    "ja": "装備",
    "ko": "장비",
    "zh-Hans": "装备",
    "it": "Equipaggiamento",
    "ru": "Снаряжение"
  },
  "Histórico de aventura": {
    "pt": "Histórico de aventura",
    "en": "Adventure history",
    "es": "Historial de aventura",
    "fr": "Historique des aventures",
    "de": "Abenteuerverlauf",
    "ja": "冒険の記録",
    "ko": "모험 기록",
    "zh-Hans": "冒险记录",
    "it": "Cronologia delle avventure",
    "ru": "История приключений"
  },
  "Sobre você": {
    "pt": "Sobre você",
    "en": "About you",
    "es": "Sobre ti",
    "fr": "À propos de vous",
    "de": "Über dich",
    "ja": "あなたについて",
    "ko": "자기소개",
    "zh-Hans": "关于你",
    "it": "Su di te",
    "ru": "О вас"
  },
  "Conte um pouco da sua jornada.": {
    "pt": "Conte um pouco da sua jornada.",
    "en": "Tell us a little about your journey.",
    "es": "Cuéntanos un poco de tu viaje.",
    "fr": "Racontez un peu votre voyage.",
    "de": "Erzähle etwas über deine Reise.",
    "ja": "あなたの旅について少し教えてください。",
    "ko": "당신의 여정을 조금 들려주세요.",
    "zh-Hans": "介绍一下你的旅程。",
    "it": "Raccontaci un po' del tuo viaggio.",
    "ru": "Расскажите немного о своём путешествии."
  },
  "Escreva sobre você...": {
    "pt": "Escreva sobre você...",
    "en": "Write about yourself...",
    "es": "Escribe sobre ti...",
    "fr": "Écrivez sur vous...",
    "de": "Schreibe etwas über dich...",
    "ja": "自己紹介を書いてください…",
    "ko": "자신에 대해 적어 주세요...",
    "zh-Hans": "介绍一下自己……",
    "it": "Scrivi di te...",
    "ru": "Расскажите о себе..."
  },
  "Escolha seu viajante": {
    "pt": "Escolha seu viajante",
    "en": "Choose your traveler",
    "es": "Elige a tu viajero",
    "fr": "Choisissez votre voyageur",
    "de": "Wähle deinen Reisenden",
    "ja": "旅人を選択",
    "ko": "여행자를 선택하세요",
    "zh-Hans": "选择你的旅行者",
    "it": "Scegli il tuo viaggiatore",
    "ru": "Выберите путешественника"
  },
  "PERSONAGEM": {
    "pt": "PERSONAGEM",
    "en": "CHARACTER",
    "es": "PERSONAJE",
    "fr": "PERSONNAGE",
    "de": "FIGUR",
    "ja": "キャラクター",
    "ko": "캐릭터",
    "zh-Hans": "角色",
    "it": "PERSONAGGIO",
    "ru": "ПЕРСОНАЖ"
  },
  "SALVAR PERFIL": {
    "pt": "SALVAR PERFIL",
    "en": "SAVE PROFILE",
    "es": "GUARDAR PERFIL",
    "fr": "ENREGISTRER LE PROFIL",
    "de": "PROFIL SPEICHERN",
    "ja": "プロフィールを保存",
    "ko": "프로필 저장",
    "zh-Hans": "保存档案",
    "it": "SALVA PROFILO",
    "ru": "СОХРАНИТЬ ПРОФИЛЬ"
  },
  "SALVAR E VOLTAR AO GAME": {
    "pt": "SALVAR E VOLTAR AO GAME",
    "en": "SAVE AND RETURN TO GAME",
    "es": "GUARDAR Y VOLVER AL JUEGO",
    "fr": "ENREGISTRER ET REVENIR AU JEU",
    "de": "SPEICHERN UND ZURÜCK ZUM SPIEL",
    "ja": "保存してゲームに戻る",
    "ko": "저장하고 게임으로 돌아가기",
    "zh-Hans": "保存并返回游戏",
    "it": "SALVA E TORNA AL GIOCO",
    "ru": "СОХРАНИТЬ И ВЕРНУТЬСЯ В ИГРУ"
  },
  "CONFIRMAR PERSONAGEM E JOGAR": {
    "pt": "CONFIRMAR PERSONAGEM E JOGAR",
    "en": "CONFIRM CHARACTER AND PLAY",
    "es": "CONFIRMAR PERSONAJE Y JUGAR",
    "fr": "CONFIRMER LE PERSONNAGE ET JOUER",
    "de": "FIGUR BESTÄTIGEN UND SPIELEN",
    "ja": "キャラクターを確定してプレイ",
    "ko": "캐릭터 확정 및 플레이",
    "zh-Hans": "确认角色并开始游戏",
    "it": "CONFERMA PERSONAGGIO E GIOCA",
    "ru": "ПОДТВЕРДИТЬ ПЕРСОНАЖА И ИГРАТЬ"
  },
  "Perfil salvo com sucesso.": {
    "pt": "Perfil salvo com sucesso.",
    "en": "Profile saved successfully.",
    "es": "Perfil guardado correctamente.",
    "fr": "Profil enregistré.",
    "de": "Profil erfolgreich gespeichert.",
    "ja": "プロフィールを保存しました。",
    "ko": "프로필이 저장되었습니다.",
    "zh-Hans": "档案已保存。",
    "it": "Profilo salvato.",
    "ru": "Профиль сохранён."
  },
  "Preencha todos os campos e informe uma data válida.": {
    "pt": "Preencha todos os campos e informe uma data válida.",
    "en": "Fill in all fields and enter a valid date.",
    "es": "Completa todos los campos e introduce una fecha válida.",
    "fr": "Remplissez tous les champs et indiquez une date valide.",
    "de": "Fülle alle Felder aus und gib ein gültiges Datum ein.",
    "ja": "すべての項目を入力し、有効な日付を指定してください。",
    "ko": "모든 항목을 입력하고 유효한 날짜를 지정하세요.",
    "zh-Hans": "填写所有字段并输入有效日期。",
    "it": "Compila tutti i campi e inserisci una data valida.",
    "ru": "Заполните все поля и укажите действительную дату."
  }
} satisfies Record<string, Record<Language, string>>;

export type ProfileText = keyof typeof profileTranslations;
