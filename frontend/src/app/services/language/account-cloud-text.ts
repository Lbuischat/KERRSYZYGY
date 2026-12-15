import type { Language } from './language.types';
// Local strings: available offline and independent of the translation API.
const languages:Language[]=['en','pt','es','fr','de','ja','ko','zh-Hans','it','ru'];
const labels:Record<string,readonly string[]>={
 'Import guest settings':['Import guest settings','Importar configurações do visitante','Importar ajustes de invitado','Importer les réglages invité','Gasteinstellungen importieren','ゲスト設定を読み込む','게스트 설정 가져오기','导入访客设置','Importa impostazioni ospite','Импорт настроек гостя'],
 'Automatic cloud checkpoint':['Automatic cloud checkpoint','Salvamento automático da posição','Guardado automático de posición','Sauvegarde automatique de la position','Automatische Positionsspeicherung','位置の自動クラウド保存','위치 자동 클라우드 저장','自动云端位置存档','Salvataggio automatico posizione','Автосохранение позиции'],
 'Copy quest to cloud':['Copy quest to cloud','Copiar missão para a nuvem','Copiar misión a la nube','Copier la quête dans le cloud','Quest in die Cloud kopieren','クエストをクラウドにコピー','퀘스트를 클라우드에 복사','将任务复制到云端','Copia missione nel cloud','Копировать задание в облако'],
 'Use guest character':['Use guest character','Usar personagem do visitante','Usar personaje de invitado','Utiliser le personnage invité','Gastcharakter verwenden','ゲストのキャラクターを使う','게스트 캐릭터 사용','使用访客角色','Usa personaggio ospite','Использовать персонажа гостя'],
 'Import':['Import','Importar','Importar','Importer','Importieren','読み込む','가져오기','导入','Importa','Импорт'],
 'Copy guest preferences only. Guest progress and account economy stay separate.':['Copy guest preferences only. Guest progress and account economy stay separate.','Copie apenas as preferências. O progresso do visitante e a economia da conta permanecem separados.','Copia solo las preferencias. El progreso del invitado y la economía de la cuenta permanecen separados.','Copie uniquement les préférences. La progression et l’économie restent séparées.','Nur Einstellungen kopieren. Gastfortschritt und Kontowirtschaft bleiben getrennt.','設定のみコピーします。ゲストの進行状況とアカウントの経済データは別々です。','설정만 복사합니다. 게스트 진행 상황과 계정 경제 데이터는 분리됩니다.','仅复制偏好设置。访客进度与账号经济数据保持独立。','Copia solo le preferenze. Progressi ospite ed economia restano separati.','Копируются только настройки. Прогресс гостя и экономика аккаунта остаются раздельными.'],
 'Sync map position every 30 seconds after matching the local and cloud checkpoint. No economy changes.':['Sync map position every 30 seconds after matching the local and cloud checkpoint. No economy changes.','Sincroniza a posição a cada 30 segundos após igualar os salvamentos local e da nuvem. Não altera a economia.','Sincroniza la posición cada 30 segundos tras igualar los puntos guardados. No cambia la economía.','Synchronise la position toutes les 30 secondes après avoir égalisé les sauvegardes. Aucun changement économique.','Synchronisiert die Position alle 30 Sekunden nach Abgleich der Speicherstände. Keine Wirtschaftsänderungen.','ローカルとクラウドの位置を一致させた後、30秒ごとに同期します。経済データは変更しません。','로컬과 클라우드 위치가 일치한 후 30초마다 동기화합니다. 경제 데이터는 변경되지 않습니다.','本地与云端位置一致后，每30秒同步一次。不改变经济数据。','Sincronizza la posizione ogni 30 secondi dopo aver allineato i salvataggi. Nessuna modifica economica.','Синхронизация позиции каждые 30 секунд после сверки сохранений. Экономика не меняется.'],
};
const pt:Record<string,string>={
 'Automatic checkpoint sync enabled.':'Salvamento automático da posição ativado.',
 'Cloud checkpoint saved.':'Posição salva na nuvem.',
 'Automatic checkpoint sync paused. Compare the saves before retrying.':'Sincronização automática pausada. Compare os salvamentos antes de tentar novamente.',
 'Save or restore the checkpoint manually before enabling automatic sync.':'Salve ou restaure a posição manualmente antes de ativar a sincronização automática.',
 'Checkpoint sync unavailable.':'Sincronização da posição indisponível.',
 'Guest settings copied. Guest progress was preserved.':'Preferências copiadas. O progresso do visitante foi preservado.',
 'Guest settings import not confirmed. Check the cloud before retrying.':'Importação não confirmada. Confira a nuvem antes de tentar novamente.',
 'Cloud copy saved as a separate task; local timer history is not imported.':'Cópia salva na nuvem como tarefa separada; o histórico local do temporizador não foi importado.',
 'Cloud copy saved. No rewards granted.':'Cópia salva na nuvem. Nenhuma recompensa concedida.',
 'Cloud copy not confirmed. Retry the same task; edited copies may conflict.':'Cópia não confirmada. Tente a mesma missão novamente; cópias editadas podem gerar conflito.',
 'Copy guest preferences to this account? This replaces account settings only. XP, credits, items and guest progress are not imported.':'Copiar as preferências do visitante para esta conta? Apenas as configurações serão substituídas. XP, créditos, itens e progresso do visitante não serão importados.',
 'Copy title, description, difficulty and timer duration to your cloud account? No rewards or private notes are uploaded.':'Copiar título, descrição, dificuldade e duração para sua conta na nuvem? Nenhuma recompensa ou anotação privada será enviada.',
};
export function accountCloudText(text:string,language:Language):string|undefined{return (Object.hasOwn(labels,text)?labels[text][languages.indexOf(language)]:undefined)??(language==='pt'&&Object.hasOwn(pt,text)?pt[text]:undefined);}
