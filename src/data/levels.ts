export interface Point {
  x: number;
  y: number;
}

export interface LevelConfig {
  id: number;
  name: string;
  timeLimit: number;
  cols: number;
  rows: number;
  boxes: number;
  // aantal losse muren binnen het speelveld
  walls: number;
  // hoe vaak dozen bij het opbouwen worden teruggetrokken (meer = meer dooreengegooid)
  pulls: number;
  // gewenst aantal zetten in de oplossing; bepaalt de moeilijkheid
  minMoves: number;
  maxMoves: number;
}

export interface Level {
  id: number;
  name: string;
  timeLimit: number;
  // '#' muur, '.' doel, '@' speler, '+' speler op doel, '$' doos, ' ' leeg
  map: string[];
}

export const LEVELS: LevelConfig[] = [
  { id: 1, name: "Opwarmen", timeLimit: 120, cols: 7, rows: 6, boxes: 1, walls: 2, pulls: 10, minMoves: 3, maxMoves: 9 },
  { id: 2, name: "Twee dozen", timeLimit: 100, cols: 8, rows: 7, boxes: 2, walls: 5, pulls: 20, minMoves: 12, maxMoves: 24 },
  { id: 3, name: "Muren in de weg", timeLimit: 90, cols: 9, rows: 7, boxes: 3, walls: 9, pulls: 40, minMoves: 20, maxMoves: 34 },
  { id: 4, name: "Doolhof", timeLimit: 85, cols: 10, rows: 8, boxes: 3, walls: 15, pulls: 60, minMoves: 28, maxMoves: 44 },
  { id: 5, name: "Het labyrint", timeLimit: 80, cols: 11, rows: 9, boxes: 4, walls: 22, pulls: 60, minMoves: 34, maxMoves: 55 },
  { id: 6, name: "Krappe gangen", timeLimit: 80, cols: 11, rows: 9, boxes: 4, walls: 24, pulls: 40, minMoves: 40, maxMoves: 60 },
  { id: 7, name: "Vijf kisten", timeLimit: 80, cols: 11, rows: 9, boxes: 5, walls: 24, pulls: 40, minMoves: 42, maxMoves: 62 },
  { id: 8, name: "Magazijn", timeLimit: 85, cols: 12, rows: 9, boxes: 5, walls: 26, pulls: 40, minMoves: 48, maxMoves: 70 },
  { id: 9, name: "Spitsuur", timeLimit: 90, cols: 12, rows: 10, boxes: 5, walls: 26, pulls: 40, minMoves: 55, maxMoves: 78 },
  { id: 10, name: "Meesterproef", timeLimit: 100, cols: 12, rows: 10, boxes: 6, walls: 26, pulls: 40, minMoves: 62, maxMoves: 90 },
];
