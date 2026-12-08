import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { environment } from '../../environments/environment';
import { TipoPoi } from '../core/models';
import { aoMudarTema, temaAtual } from './tema';

export interface Coord { lat: number; lng: number }

let configurado = false;

function configurarGoogle() {
  if (!configurado) {
    setOptions({ key: environment.googleMaps.apiKey, v: 'weekly', language: 'pt-BR', region: 'BR' });
    configurado = true;
  }
}

/** Carrega o Google Maps JavaScript API uma única vez. */
async function carregarGoogle() {
  configurarGoogle();
  const [maps, marker] = await Promise.all([importLibrary('maps'), importLibrary('marker')]);
  return { maps, marker };
}

/** Bibliotecas do Google usadas na busca de lugares e nas rotas (Places API (New) e Routes API). */
async function lugares(): Promise<google.maps.PlacesLibrary> {
  configurarGoogle();
  return (await importLibrary('places')) as google.maps.PlacesLibrary;
}

/** Cor das rotas traçadas (verde da marca, com contorno branco). */
export const COR_ROTA = '#2f9a4a';
/** Durante o trajeto: o que falta fica azul e o que já foi percorrido, laranja. */
export const COR_TRAJETO_RESTANTE = '#1e6fd9';
export const COR_TRAJETO_PERCORRIDO = '#f0773a';

/** Carrega antes a busca do Google, para as sugestões aparecerem já na primeira digitação. */
export function precarregarBusca() {
  lugares().catch(() => {});
}

/**
 * Preferência por resultados perto de Florianópolis, sem limitar: lugares de qualquer
 * cidade ou país também aparecem (raio máximo aceito pelo Google: 50 km).
 */
const PERTO_DE_FLORIPA = {
  center: { lat: environment.centro.latitude, lng: environment.centro.longitude },
  radius: 50000,
};

export const EMOJI_POI: Record<TipoPoi, string> = {
  BICICLETARIO: '🅿️',
  OFICINA: '🔧',
  PONTO_APOIO: '🚰',
  TERMINAL: '🚌',
};

export interface OpcoesMarcador {
  titulo?: string;
  /** Texto do balão (mostrado com textContent, sem risco de HTML injetado). */
  popup?: string;
  aoClicar?: () => void;
}

type Sobreposicao = google.maps.marker.AdvancedMarkerElement | google.maps.Polyline;

/** Um google.maps.Map com a div onde ele foi criado, para ser reaproveitado. */
interface MapaReutilizavel {
  div: HTMLDivElement;
  map: google.maps.Map;
  info: google.maps.InfoWindow;
  /** Tema com que o mapa foi criado (o Google só aceita o tema na criação). */
  escuro: boolean;
}

/** true se o site está no tema escuro (do sistema ou escolhido no botão de sol/lua). */
function temaEscuro(): boolean {
  return temaAtual() === 'escuro';
}

type Libs = Awaited<ReturnType<typeof carregarGoogle>>;

/** Pega um mapa livre do tema pedido ou cria um novo. */
function obterMapa(libs: Libs, escuro: boolean, centro: google.maps.LatLngLiteral, zoom: number): MapaReutilizavel {
  const i = livres.findIndex((l) => l.escuro === escuro);
  if (i >= 0) {
    const item = livres.splice(i, 1)[0];
    item.map.setCenter(centro);
    item.map.setZoom(zoom);
    return item;
  }
  const div = document.createElement('div');
  div.style.width = '100%';
  div.style.height = '100%';
  const map = new libs.maps.Map(div, {
    center: centro,
    zoom,
    mapId: environment.googleMaps.mapId,
    streetViewControl: false,
    mapTypeControl: false,
    fullscreenControl: false,
    clickableIcons: false,
    // O Google só aceita o tema na criação do mapa (funciona com mapId).
    colorScheme: escuro ? 'DARK' : 'LIGHT',
  });
  return { div, map, info: new libs.maps.InfoWindow(), escuro };
}

/** Mapas abertos agora, para trocar de cor junto com o tema do site. */
const abertos = new Set<MapaBiciclo>();
aoMudarTema(() => abertos.forEach((m) => m.acompanharTema()));

/**
 * Mapas livres para reaproveitar. O Google Maps não libera a memória de um mapa
 * descartado, então criar um novo a cada visita de tela faz a memória crescer sem
 * parar. Ao sair da tela o mapa volta para cá (ver destruir()) e a próxima tela o usa.
 */
const livres: MapaReutilizavel[] = [];

/**
 * Pequena camada sobre o Google Maps para as telas não dependerem da API do Google
 * diretamente: criar mapa, marcadores, linhas e cliques.
 */
export class MapaBiciclo {
  /** Tudo o que esta tela pôs no mapa, para tirar ao sair (o mapa é reaproveitado). */
  private sobreposicoes = new Set<Sobreposicao>();
  private ouvintes: google.maps.MapsEventListener[] = [];
  /** Eventos pedidos pela tela, para religar quando o mapa é trocado pelo de outro tema. */
  private eventos: { nome: string; fn: (...a: any[]) => void }[] = [];
  private destruido = false;

  private constructor(
    private item: MapaReutilizavel,
    private libs: Libs,
  ) {
    abertos.add(this);
  }

  get map(): google.maps.Map {
    return this.item.map;
  }

  private get info(): google.maps.InfoWindow {
    return this.item.info;
  }

  /**
   * Coloca um mapa dentro do elemento (reaproveitando um livre, se houver). Se a chave
   * estiver faltando ou errada, mostra um aviso no lugar. Chame destruir() no ngOnDestroy.
   */
  static async criar(el: HTMLElement, zoom = 13): Promise<MapaBiciclo | null> {
    if (environment.googleMaps.apiKey.startsWith('COLE_')) {
      el.innerHTML = '<p class="mapa-aviso">Configure a chave do Google Maps em src/environments/environment.ts (veja o README).</p>';
      return null;
    }
    try {
      const libs = await carregarGoogle();
      // A tela pode ter sido fechada enquanto o Google carregava.
      if (!el.isConnected) return null;
      const centro = { lat: environment.centro.latitude, lng: environment.centro.longitude };
      const item = obterMapa(libs, temaEscuro(), centro, zoom);
      el.appendChild(item.div);
      return new MapaBiciclo(item, libs);
    } catch {
      el.innerHTML = '<p class="mapa-aviso">Não foi possível carregar o Google Maps. Confira a internet e a chave.</p>';
      return null;
    }
  }

  /** Tira marcadores, linhas e cliques desta tela e devolve o mapa para reaproveitar. */
  destruir() {
    if (this.destruido) return;
    this.destruido = true;
    abertos.delete(this);
    this.info.close();
    this.limpar([...this.sobreposicoes]);
    this.ouvintes.forEach((o) => o.remove());
    this.ouvintes = [];
    this.eventos = [];
    this.item.div.remove();
    livres.push(this.item);
  }

  /**
   * Chamado quando o tema do site muda: põe no lugar um mapa da cor nova, na mesma
   * posição, e passa para ele os marcadores, as linhas e os cliques desta tela.
   */
  acompanharTema() {
    const escuro = temaEscuro();
    if (this.destruido || this.item.escuro === escuro) return;
    const antigo = this.item;
    const pai = antigo.div.parentElement;
    if (!pai) return;
    const c = antigo.map.getCenter();
    const centro = c ? { lat: c.lat(), lng: c.lng() } : { lat: environment.centro.latitude, lng: environment.centro.longitude };
    const novo = obterMapa(this.libs, escuro, centro, antigo.map.getZoom() ?? 13);

    antigo.info.close();
    this.ouvintes.forEach((o) => o.remove());
    pai.replaceChild(novo.div, antigo.div);
    this.item = novo;
    for (const it of this.sobreposicoes) {
      if (it instanceof google.maps.Polyline) it.setMap(novo.map);
      else it.map = novo.map;
    }
    this.ouvintes = this.eventos.map((e) => novo.map.addListener(e.nome, e.fn));
    livres.push(antigo);
  }

  private ouvir(nome: string, fn: (...a: any[]) => void) {
    this.eventos.push({ nome, fn });
    this.ouvintes.push(this.map.addListener(nome, fn));
  }

  /** Remove marcadores/linhas do mapa e esvazia a lista. */
  limpar(itens: Sobreposicao[]) {
    for (const it of itens) {
      google.maps.event.clearInstanceListeners(it);
      if (it instanceof google.maps.Polyline) it.setMap(null);
      else it.map = null;
      this.sobreposicoes.delete(it);
    }
    itens.length = 0;
  }

  private guardar<T extends Sobreposicao>(it: T): T {
    this.sobreposicoes.add(it);
    return it;
  }

  centro(): Coord {
    const c = this.map.getCenter()!;
    return { lat: c.lat(), lng: c.lng() };
  }

  centralizar(p: Coord, zoom?: number) {
    this.map.panTo(p);
    if (zoom) this.map.setZoom(zoom);
  }

  /** Ajusta o zoom para mostrar todos os pontos. */
  enquadrar(pontos: Coord[]) {
    const b = new google.maps.LatLngBounds();
    pontos.forEach((p) => b.extend(p));
    this.map.fitBounds(b, 40);
  }

  aoClicar(cb: (p: Coord) => void) {
    this.ouvir('click', (e: google.maps.MapMouseEvent) => e.latLng && cb({ lat: e.latLng.lat(), lng: e.latLng.lng() }));
  }

  aoMover(cb: () => void) {
    this.ouvir('idle', cb);
  }

  /** Marcador em forma de gota com um emoji, no estilo do protótipo. */
  marcador(p: Coord, conteudo: string, cor = '#14233a', op: OpcoesMarcador = {}) {
    const gota = document.createElement('div');
    gota.className = 'marcador';
    const span = document.createElement('span');
    span.style.background = cor;
    const i = document.createElement('i');
    i.textContent = conteudo;
    span.appendChild(i);
    gota.appendChild(span);

    const m = new this.libs.marker.AdvancedMarkerElement({
      map: this.map, position: p, content: gota, title: op.titulo ?? '', gmpClickable: !!(op.popup || op.aoClicar),
    });
    if (op.popup || op.aoClicar) {
      m.addListener('click', () => {
        if (op.popup) {
          const div = document.createElement('div');
          div.className = 'mapa-popup';
          div.textContent = op.popup;
          this.info.setContent(div);
          this.info.open({ map: this.map, anchor: m });
        }
        op.aoClicar?.();
      });
    }
    return this.guardar(m);
  }

  marcadorPoi(p: Coord, tipo: TipoPoi, op: OpcoesMarcador = {}) {
    return this.marcador(p, EMOJI_POI[tipo] ?? '📍', '#ffffff', op);
  }

  /** Move um marcador já existente (ou cria, se ainda não existe). */
  mover(m: google.maps.marker.AdvancedMarkerElement | null, p: Coord, conteudo: string, cor: string) {
    if (m) {
      m.position = p;
      m.map = this.map;
      return this.guardar(m);
    }
    return this.marcador(p, conteudo, cor);
  }

  linha(pontos: Coord[], cor = '#1e6fd9', peso = 5, zIndex = 1) {
    return this.guardar(new this.libs.maps.Polyline({ map: this.map, path: pontos, strokeColor: cor, strokeWeight: peso, strokeOpacity: 0.95, zIndex }));
  }

  /**
   * Linha de rota em destaque: contorno branco por baixo e a cor por cima, para aparecer
   * sobre ruas, mar e parques. Devolve as duas para dar para encurtar durante o trajeto.
   */
  linhaRota(pontos: Coord[], cor = COR_ROTA): google.maps.Polyline[] {
    return [this.linha(pontos, '#ffffff', 10, 2), this.linha(pontos, cor, 6, 3)];
  }

  fecharPopup() {
    this.info.close();
  }
}

/** Distância em metros entre dois pontos (fórmula de haversine, a mesma da API). */
export function distanciaMetros(a: Coord, b: Coord): number {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export interface Lugar { lat: number; lon: number; nome: string }

/** Tira o CEP e o país do fim do endereço do Google ("..., Florianópolis - SC, 88020-060, Brasil"). */
function enderecoCurto(endereco: string): string {
  return endereco.replace(/,\s*Bra[sz]il$/i, '').replace(/,\s*\d{5}-?\d{3}$/, '');
}

/**
 * Busca um endereço ou lugar pelo texto no Google (Places API (New) - Text Search), como na
 * caixa de busca do Google Maps: aceita "Rua X, 100", "Beiramar Shopping", "Praia Mole"...
 * Qualquer lugar do mundo; os de perto de Florianópolis vêm primeiro.
 */
export async function buscarEndereco(texto: string): Promise<Lugar | null> {
  if (!texto.trim()) return null;
  const { Place } = await lugares();
  const { places } = await Place.searchByText({
    textQuery: texto,
    fields: ['displayName', 'formattedAddress', 'location'],
    maxResultCount: 1,
    language: 'pt-BR',
    region: 'br',
    locationBias: PERTO_DE_FLORIPA,
  });
  const p = places[0];
  if (!p?.location) return null;
  const endereco = enderecoCurto(p.formattedAddress ?? '');
  const nome = p.displayName && !endereco.startsWith(p.displayName) ? `${p.displayName} - ${endereco}` : endereco || p.displayName || texto;
  return { lat: p.location.lat(), lon: p.location.lng(), nome };
}

/**
 * Sugestões do Google enquanto a pessoa digita (Places API (New) - Autocomplete).
 * Use o mesmo token durante uma digitação: o Google cobra a sessão, não cada letra.
 */
export async function sugerirEnderecos(texto: string, sessao?: google.maps.places.AutocompleteSessionToken): Promise<string[]> {
  if (texto.trim().length < 3) return [];
  try {
    const { AutocompleteSuggestion } = await lugares();
    const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
      input: texto,
      language: 'pt-BR',
      region: 'br',
      locationBias: PERTO_DE_FLORIPA,
      sessionToken: sessao,
    });
    return suggestions.map((s) => s.placePrediction?.text.toString()).filter((t): t is string => !!t);
  } catch {
    return [];
  }
}

export async function novaSessaoDeBusca(): Promise<google.maps.places.AutocompleteSessionToken> {
  const { AutocompleteSessionToken } = await lugares();
  return new AutocompleteSessionToken();
}

/** false depois que o Google recusar o Geocoding (API não ativada na chave): passa direto para o Places. */
let geocodingLiberado = true;

/**
 * Endereço de uma coordenada, pelo Google. Usa a Geocoding API; se ela não estiver ativada na
 * chave, usa o endereço do lugar mais próximo (Places API (New) - Nearby Search).
 * Devolve null se o Google não achar nada por perto.
 */
export async function buscarEnderecoPorPosicao(lat: number, lon: number): Promise<string | null> {
  const lib = await lugares();
  if (geocodingLiberado) {
    try {
      const { Geocoder } = (await importLibrary('geocoding')) as google.maps.GeocodingLibrary;
      const { results } = await new Geocoder().geocode({ location: { lat, lng: lon }, language: 'pt-BR' });
      if (results[0]) return enderecoCurto(results[0].formatted_address);
    } catch (e) {
      if (String((e as { code?: string })?.code ?? e).includes('REQUEST_DENIED')) geocodingLiberado = false;
    }
  }
  try {
    const { places } = await lib.Place.searchNearby({
      locationRestriction: { center: { lat, lng: lon }, radius: 150 },
      rankPreference: lib.SearchNearbyRankPreference.DISTANCE,
      maxResultCount: 1,
      fields: ['formattedAddress'],
      language: 'pt-BR',
      region: 'br',
    });
    return places[0]?.formattedAddress ? enderecoCurto(places[0].formattedAddress) : null;
  } catch {
    return null;
  }
}

/** Rota de bicicleta pelo Google (Routes API). Devolve null se o Google não achar rota. */
export async function rotaDeBicicleta(a: Coord, b: Coord): Promise<{ linha: Coord[]; distancia: number; duracao: number } | null> {
  configurarGoogle();
  const { Route } = (await importLibrary('routes')) as google.maps.RoutesLibrary;
  const { routes } = await Route.computeRoutes({
    origin: a,
    destination: b,
    travelMode: 'BICYCLING',
    language: 'pt-BR',
    region: 'br',
    fields: ['distanceMeters', 'durationMillis', 'path'],
  });
  const r = routes?.[0];
  if (!r?.path?.length) return null;
  return {
    linha: r.path.map((p) => ({ lat: p.lat, lng: p.lng })),
    distancia: r.distanceMeters ?? 0,
    duracao: (r.durationMillis ?? 0) / 1000,
  };
}
