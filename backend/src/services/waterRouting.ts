export interface Nodo {
  id: string;
  codigo_etiqueta: string;
  tipo: 'POZO' | 'VALVULA' | 'SECTOR_RIEGO' | 'UNION_T';
  estado_operativo: 'OPERATIVO' | 'AVERIADO_BLOQUEADO' | 'MANTENIMIENTO';
  estado_valvula: 'ABIERTA' | 'CERRADA';
}

export interface Tuberia {
  id: string;
  nodo_a_id: string;
  nodo_b_id: string;
  operativa: boolean;
}

export interface ResultadoRuta {
  posible: boolean;
  camino_nodos: Nodo[];
  valvulas_a_abrir: Nodo[];
  valvulas_a_cerrar: Nodo[];
  mensaje?: string;
}

export function calcularRutaAgua(
  origenId: string,
  destinoId: string,
  nodos: Nodo[],
  tuberias: Tuberia[]
): ResultadoRuta {
  const mapaNodos = new Map<string, Nodo>(nodos.map(n => [n.id, n]));
  const adyacencia = new Map<string, string[]>();

  for (const nodo of nodos) {
    adyacencia.set(nodo.id, []);
  }

  for (const tuberia of tuberias) {
    if (!tuberia.operativa) continue;

    const nodoA = mapaNodos.get(tuberia.nodo_a_id);
    const nodoB = mapaNodos.get(tuberia.nodo_b_id);

    if (!nodoA || !nodoB) continue;
    if (nodoA.estado_operativo === 'AVERIADO_BLOQUEADO' || nodoB.estado_operativo === 'AVERIADO_BLOQUEADO') {
      continue;
    }

    adyacencia.get(tuberia.nodo_a_id)?.push(tuberia.nodo_b_id);
    adyacencia.get(tuberia.nodo_b_id)?.push(tuberia.nodo_a_id);
  }

  const cola: string[] = [origenId];
  const visitados = new Set<string>([origenId]);
  const predecesor = new Map<string, string>();
  let encontrado = false;

  while (cola.length > 0) {
    const actual = cola.shift()!;
    if (actual === destinoId) {
      encontrado = true;
      break;
    }

    const vecinos = adyacencia.get(actual) || [];
    for (const vecino of vecinos) {
      if (!visitados.has(vecino)) {
        visitados.add(vecino);
        predecesor.set(vecino, actual);
        cola.push(vecino);
      }
    }
  }

  if (!encontrado) {
    return {
      posible: false,
      camino_nodos: [],
      valvulas_a_abrir: [],
      valvulas_a_cerrar: [],
      mensaje: 'No hay conexión continua disponible o existen válvulas averiadas bloqueando el paso.'
    };
  }

  const caminoIds: string[] = [];
  let curr: string | undefined = destinoId;
  while (curr) {
    caminoIds.unshift(curr);
    curr = predecesor.get(curr);
  }

  const caminoNodos = caminoIds.map(id => mapaNodos.get(id)!);
  const setCaminoIds = new Set(caminoIds);

  const valvulasAAbrir: Nodo[] = [];
  const valvulasACerrar: Nodo[] = [];

  // Válvulas sobre la ruta principal
  for (const nodo of caminoNodos) {
    if (nodo.tipo === 'VALVULA') {
      valvulasAAbrir.push(nodo);
    }
  }

  // Válvulas en ramales adyacentes que deben permanecer cerradas
  for (const idEnCamino of caminoIds) {
    const vecinos = adyacencia.get(idEnCamino) || [];
    for (const vecinoId of vecinos) {
      if (!setCaminoIds.has(vecinoId)) {
        const vecinoNodo = mapaNodos.get(vecinoId);
        if (vecinoNodo && vecinoNodo.tipo === 'VALVULA') {
          valvulasACerrar.push(vecinoNodo);
        }
      }
    }
  }

  return {
    posible: true,
    camino_nodos: caminoNodos,
    valvulas_a_abrir: valvulasAAbrir,
    valvulas_a_cerrar: valvulasACerrar
  };
}