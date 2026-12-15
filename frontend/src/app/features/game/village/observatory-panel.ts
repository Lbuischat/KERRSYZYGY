import type { ObservatoryAccess, ObservatoryState } from '../../../services/backend/backend-read.service';

// Monta o painel e encerra as consultas quando o jogador fecha a janela.
const PRICE = 50;

function nasaUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    if (url.hostname !== 'nasa.gov' && !url.hostname.endsWith('.nasa.gov')) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function mountObservatoryPanel(
  body: HTMLElement,
  access: ObservatoryAccess | undefined,
  balance: () => number,
): () => void {
  const doc = body.ownerDocument;
  const controller = new AbortController();
  let timer: ReturnType<typeof setInterval> | undefined;
  let state: ObservatoryState | undefined;
  let busy = false;
  const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => {
    const node = doc.createElement(tag);
    node.textContent = text;
    return node;
  };
  const intro = element('p', 'Sirius: O céu guarda histórias de mundos distantes. Que tal descobrir uma delas?');
  Object.assign(intro.style, { color: '#cdbce8', fontStyle: 'italic' });
  const wallet = element('p');
  wallet.style.color = '#e8c78f';
  const clock = element('p');
  clock.style.color = '#b6accf';
  const message = element('p');
  message.setAttribute('role', 'status');
  const content = element('section');
  Object.assign(content.style, { padding: '16px', border: '1px solid #514764', borderRadius: '10px', background: '#151327' });
  const action = element('button', 'Observar · 50 créditos');
  action.type = 'button';
  Object.assign(action.style, { background: '#51416f', border: '1px solid #a897c9', borderRadius: '7px', padding: '12px', marginTop: '12px', width: '100%', color: '#fff', cursor: 'pointer', fontWeight: 'bold' });
  body.append(intro, wallet, clock, content, message, action);

  const setButton = (label: string, disabled: boolean) => {
    action.textContent = label;
    action.disabled = disabled;
    action.style.opacity = disabled ? '.5' : '1';
    action.style.cursor = disabled ? 'not-allowed' : 'pointer';
  };
  const render = () => {
    wallet.textContent = `Saldo: ${state?.balance ?? balance()} créditos`;
    content.replaceChildren();
    const observation = state?.observation;
    const expired = !!state && Date.now() >= state.expiresAt;
    if (observation && !expired) {
      const h = element('h3', observation.title);
      h.style.color = '#dac5ff';
      content.append(h, element('small', observation.date));
      const image = nasaUrl(observation.imageUrl);
      const link = nasaUrl(observation.permalink);
      if (image) {
        const img = element('img');
        img.alt = observation.title;
        img.referrerPolicy = 'no-referrer';
        Object.assign(img.style, { width: '100%', maxHeight: '340px', objectFit: 'contain', borderRadius: '8px', marginTop: '12px' });
        img.addEventListener('error', () => { img.replaceWith(element('p', 'Imagem indisponível. Consulte a publicação original.')); }, { once: true });
        img.src = image;
        content.append(img);
      }
      if (!image) content.append(element('p', 'Imagem disponível na publicação original.'));
      content.append(element('p', observation.explanation), element('small', observation.credit));
      if (link) {
        const source = element('a', 'Ver publicação original na NASA');
        source.href = link;
        source.target = '_blank';
        source.rel = 'noopener noreferrer';
        Object.assign(source.style, { display: 'block', color: '#d0b9ff', marginTop: '10px' });
        content.append(source);
      }
      setButton(state?.freePreview ? 'Consulta gratuita · fonte original' : 'Observação desbloqueada nesta hora', true);
    } else {
      const h = element('h3', 'Além das estrelas');
      h.style.color = '#dac5ff';
      content.append(h, element('p', 'Uma descoberta astronômica por hora. Revisitas gratuitas enquanto a observação estiver disponível.'));
      if (!access) setButton('Observar · 50 créditos', true);
      else if (!state || expired) setButton('Consultar observação', busy);
      else setButton('Observar · 50 créditos', busy || state.balance < PRICE);
    }
    if (busy) setButton('Consultando o observatório…', true);
  };
  const tick = () => {
    if (!state) { clock.textContent = ''; return; }
    const seconds = Math.max(0, Math.ceil((state.expiresAt - Date.now()) / 1000));
    const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    clock.textContent = seconds ? `Próxima descoberta em ${time}` : 'Uma nova descoberta pode estar disponível.';
    if (!seconds && !busy && action.textContent !== 'Consultar observação') render();
  };
  const run = async (purchase: boolean) => {
    if (!access || busy || controller.signal.aborted) return;
    busy = true;
    message.textContent = '';
    render();
    try {
      const result = purchase && state
        ? await access.purchaseObservation(state.observationId, controller.signal)
        : await access.getObservatoryStatus(controller.signal);
      if (controller.signal.aborted) return;
      state = result;
      message.textContent = purchase && state.observation && !state.freePreview ? 'Observação liberada.' : ''; 
    } catch (error: unknown) {
      if (controller.signal.aborted) return;
      // Depois de uma falha de rede, reconciliar o estado antes de tentar comprar novamente.
      state = undefined;
      message.textContent = error instanceof Error ? error.message : 'Não foi possível confirmar a operação. Consulte novamente.';
    } finally {
      busy = false;
      if (!controller.signal.aborted) { render(); tick(); }
    }
  };
  action.addEventListener('click', () => {
    if (busy || !access) return;
    const canPurchase = !!state && Date.now() < state.expiresAt && !state.observation && state.balance >= PRICE;
    void run(canPurchase);
  });
  render();
  if (access) {
    timer = setInterval(tick, 1000);
    void run(false);
  } else {
    message.textContent = 'A conexão autenticada do observatório ainda não está habilitada. Nenhum crédito será descontado.';
  }
  return () => {
    controller.abort();
    if (timer !== undefined) clearInterval(timer);
  };
}
