// Conversa com o servidor do juiz (servidor/app.py). Os tipos espelham o que as rotas devolvem.
import { fetch as fetchExpo } from 'expo/fetch';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { acertarRelogio } from './quando';

export const SERVIDOR = (process.env.EXPO_PUBLIC_SERVIDOR_URL ?? 'http://localhost:7860').replace(/\/$/, '');

export type Tema = { id: string; nome: string; emoji: string; cor: string; onde: string };
// Aba do jogo além do Mapa livre (Paisagens, Treino ao ar livre, Academias): conta = o que vale nela
export type Aba = Tema & { conta: string };
export type Modo = 'livre' | 'paisagens' | 'treino' | 'academia' | 'competicao';
export type Desafio = { texto: string; feito: number; alvo: number; ok: boolean };
export type Estado = {
  convidado: boolean;
  apelido: string;
  pontos_hoje: number;
  posicao: number | null;
  pontos_abas?: Partial<Record<Modo, number>>;
  espera_competicao?: number; // segundos até a próxima foto de partida na Competição
  tema_do_dia: Tema;
  dia: { lupa: number; lupa_cheia: boolean; desafios: Desafio[] };
  corrente: number;
  meta: { feitas: number; alvo: number; aberta: boolean; cumprida: boolean; faltam_min: number; comeca: string; termina: string };
};
export type Cartao = {
  aceita: boolean;
  pontos: number;
  tema: Tema | null;
  achado: string;
  juizes: string;
  motivo?: string;
  partes?: string[];
  bonus?: string[];
  destaque?: string;
  pode_contestar: boolean;
};
export type Julgamento =
  | { status: 'borrada'; titulo?: string; mensagem: string }
  | { status: 'ok'; id: string; cartao: Cartao; avisos: string[]; aviso_juiz: string | null; pontos_hoje: number; posicao: number | null };
export type LinhaPodio = { posicao: number; apelido: string; pontos: number; achados: number; voce: boolean };
export type DadosGraficosPodio = {
  dias: string[]; temas: string[];
  jogadores: { apelido: string; por_dia: number[]; por_tema: number[];
    capturas_por_dia?: number[]; capturas_por_tema?: number[]; pontos_jogo?: number; bonus?: number }[];
};
export type Podio = { ranking: LinhaPodio[]; guardioes: { apelido: string; quadrados: number }[]; donos?: { apelido: string; quadrados: number }[];
  graficos?: DadosGraficosPodio };
export type Medalha = { id: string; nome: string; conta: string; nivel: 'bronze' | 'prata' | 'ouro' | null; valor: number; proximo: number };
export type Colecao = {
  resumo: { pontos: number; achados: number; corrente: number; fotos: number; recusadas: number };
  estilo: string | null;
  album: { tema: Tema; colados: { achado: string; turma: number }[]; total: number; faltam: { dica: string; turma: number }[]; medalha: Medalha | null }[];
  medalhas: Medalha[];
};
export type Lugar = { tema: string; nome: string; tipo: string | null; lat: number; lon: number; distancia_km: number; mapa: string };
export type Mancha = { celula: string; tema: string; n: number; achados: string[]; lat: number; lon: number; guardiao: string | null };
export type Mapa = { lugares: Lugar[]; manchas: Mancha[]; lugares_ok?: boolean };

export type TipoAviso = 'juiz' | 'app' | 'outro';

// Chat com amigos (servidor/chat.py)
export type CartaoAchado = { tema: string; nome: string; emoji: string; cor: string; achado: string; pontos: number; aba: Modo };
export type Mensagem = { id: number; de: string; minha: boolean; texto: string; sistema: boolean; foto: string | null;
  cartao: CartaoAchado | null; criado_em: string };
export type Amigo = { apelido: string; nao_lidas: number; ultima: { texto: string; minha: boolean; criado_em: string } | null };
// Estatísticas da aba Amigos: baldes de ordem fixa, já com zero onde não houve foto
export type Balde = { chave: string; valor: number };
export type Estatisticas = {
  apelido: string;
  resumo: { pontos: number; fotos: number; aceitas: number; achados: number; corrente: number; melhor_dia: number; km: number; dias_jogados: number };
  por_dia: Balde[]; por_tema: Balde[]; por_aba: Balde[]; por_hora: Balde[]; por_semana: Balde[]; por_clima: Balde[]; top_achados: Balde[];
  compartilha_top_achados?: boolean;
};
export type Amigos = { amigos: Amigo[]; recebidos: string[]; enviados: string[] };

export class ErroApi extends Error {
  constructor(public status: number, mensagem: string) {
    super(mensagem);
  }
}

// O provedor de sessão (sessao.tsx) diz quais cabeçalhos mandar: o token do Supabase ou o apelido de teste.
let cabecalhos: () => Promise<Record<string, string>> = async () => ({});
export function usarCabecalhos(fonte: typeof cabecalhos) {
  cabecalhos = fonte;
}

async function chamar<T>(caminho: string, init: RequestInit = {}, enviar: typeof fetch = fetch): Promise<T> {
  let resp: Response;
  try {
    // o ngrok grátis responde uma página de aviso no lugar do juiz sem este cabeçalho
    const headers = { 'ngrok-skip-browser-warning': '1', ...(await cabecalhos()), ...(init.headers as object) };
    resp = await enviar(SERVIDOR + caminho, { ...init, headers });
  } catch (erro) {
    console.warn('falha ao chamar o juiz', caminho, erro);
    throw new ErroApi(0, 'Sem conexão com o servidor do juiz. Confira a internet e tente de novo.');
  }
  const agoraDoJuiz = resp.headers.get('X-Agora');
  if (agoraDoJuiz) acertarRelogio(Number(agoraDoJuiz));
  if (!resp.ok) {
    const corpo = await resp.json().catch(() => ({}));
    const detalhe = typeof corpo.detail === 'string' ? corpo.detail : 'O servidor do juiz não respondeu direito.';
    throw new ErroApi(resp.status, detalhe);
  }
  return resp.json() as Promise<T>;
}

const json = (corpo: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(corpo),
});

export type Treino = {
  total: number; minhas: number; por_tema: Record<string, number>; por_tipo: Record<string, number>;
  meta_tema: number; meta_tipo: number; objetos: Record<string, string[]>;
};

async function anexarFoto(form: FormData, uri: string) {
  if (Platform.OS === 'web') {
    form.append('foto', await (await fetch(uri)).blob(), 'foto.jpg');
  } else {
    // SDK 58: o arquivo vai como File do expo-file-system, enviado pelo fetch do expo (o {uri, name, type} antigo falha)
    form.append('foto', new File(uri), 'foto.jpg');
  }
}

const envioDeArquivo = () => (Platform.OS === 'web' ? undefined : (fetchExpo as unknown as typeof fetch));

export const api = {
  estado: () => chamar<Estado>('/estado'),
  podio: (periodo: string, tema?: string | null, modo: Modo = 'livre', jogadores: string[] = []) =>
    chamar<Podio>(`/podio?periodo=${periodo}&modo=${modo}${tema ? `&tema=${encodeURIComponent(tema)}` : ''}` +
      jogadores.map((nome) => `&jogador=${encodeURIComponent(nome)}`).join('')),
  colecao: () => chamar<Colecao>('/colecao'),
  temas: () => chamar<{ temas: Tema[]; tema_do_dia: string; modos: string[]; abas?: Aba[] }>('/temas'),
  // A posição vai no corpo, nunca na URL (a URL acaba nos logs do servidor)
  mapa: (lat: number, lon: number, modo: Modo = 'livre') => chamar<Mapa>('/mapa', json({ lat, lon, modo })),
  contestar: (id: string, tema: string) => chamar<{ ok: boolean }>('/contestar', json({ id, tema })),
  avisar: (tipo: TipoAviso, texto: string, captura?: string) =>
    chamar<{ ok: boolean }>('/aviso', json({ tipo, texto, captura: captura ?? null, aparelho: `${Platform.OS} ${Platform.Version}` })),
  async julgar(uri: string, posicao: { lat: number; lon: number } | null, modo: Modo = 'livre') {
    const form = new FormData();
    await anexarFoto(form, uri);
    if (posicao) {
      form.append('lat', String(posicao.lat));
      form.append('lon', String(posicao.lon));
    }
    form.append('modo', modo);
    return chamar<Julgamento>('/julgar', { method: 'POST', body: form }, envioDeArquivo());
  },

  // Fotos para treinar o juiz: só no PC do juiz, sem GPS e sem EXIF
  async treinoFoto(uri: string, tema: string, tipo: string, achado = '', modelo = '') {
    const form = new FormData();
    await anexarFoto(form, uri);
    form.append('tema', tema);
    form.append('tipo', tipo);
    form.append('achado', achado);
    form.append('modelo', modelo);
    form.append('aparelho', `${Platform.OS} ${Platform.Version}`);
    return chamar<{ ok: boolean }>('/treino/foto', { method: 'POST', body: form }, envioDeArquivo());
  },
  // A IA de visão sugere tema e modelo para a pessoa confirmar ou corrigir (nada é gravado)
  async treinoSugerir(uri: string) {
    const form = new FormData();
    await anexarFoto(form, uri);
    return chamar<{ tema: string | null; achado: string; aviso: string | null }>('/treino/sugerir', { method: 'POST', body: form }, envioDeArquivo());
  },
  treinoContagem: () => chamar<Treino>('/treino/contagem'),

  amigos: () => chamar<Amigos>('/amigos'),
  estatisticas: (com?: string | null) =>
    chamar<{ eu: Estatisticas; amigo: Estatisticas | null }>(`/amigos/estatisticas${com ? `?com=${encodeURIComponent(com)}` : ''}`),
  compartilharTopAchados: (compartilhar: boolean) =>
    chamar<{ compartilha_top_achados: boolean }>('/amigos/estatisticas/privacidade', json({ compartilhar })),
  placarAmigos: (periodo: string, modo: Modo = 'livre') =>
    chamar<{ ranking: LinhaPodio[] }>(`/amigos/placar?periodo=${periodo}&modo=${modo}`),
  pedirAmizade: (apelido: string) => chamar<{ estado: 'pedido' | 'aceita' }>('/amigos', json({ apelido })),
  responderAmizade: (apelido: string, aceitar: boolean) => chamar<{ ok: boolean }>('/amigos/responder', json({ apelido, aceitar })),
  desfazerAmizade: (apelido: string) => chamar<{ ok: boolean }>('/amigos/remover', json({ apelido })),
  bloquear: (apelido: string) => chamar<{ ok: boolean }>('/bloquear', json({ apelido })),
  naoLidas: () => chamar<{ nao_lidas: number }>('/chat/novas'),
  conversa: (apelido: string) => chamar<{ mensagens: Mensagem[] }>(`/conversa/${encodeURIComponent(apelido)}`),
  apagarMensagem: (id: number) => chamar<{ ok: boolean }>(`/mensagem/${id}`, { method: 'DELETE' }),
  denunciar: (id: number, motivo: string) => chamar<{ ok: boolean }>('/denunciar', json({ id, motivo })),
  async enviarMensagem(apelido: string, m: { texto?: string; foto?: string; captura?: string }) {
    const form = new FormData();
    form.append('texto', m.texto ?? '');
    if (m.captura) form.append('captura', m.captura);
    if (m.foto) await anexarFoto(form, m.foto);
    return chamar<Mensagem>(`/conversa/${encodeURIComponent(apelido)}`, { method: 'POST', body: form }, envioDeArquivo());
  },
};
