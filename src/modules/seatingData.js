// Datos de ejemplo compartidos por la demo de mesas y su vista previa en la landing.
export const GROUPS = {
  novia: { label: "Familia de la novia", color: "#C96D5A" },
  novio: { label: "Familia del novio", color: "#4A5E3A" },
  amigos: { label: "Amigos", color: "#B8914F" },
  trabajo: { label: "Trabajo", color: "#6C7FA6" },
};

const RAW = [
  ["Abuela Rosa", "novia", "ok", "quiet"], ["Tía Marta", "novia"], ["Tío Jorge", "novia"], ["Prima Sofi", "novia"],
  ["Prima Vale", "novia"], ["Padrino Beto", "novia"], ["Tía Elena", "novia"], ["Tío Hugo", "novia", "pending"],
  ["Primo Leo", "novia"], ["Prima Flor", "novia"], ["Mamá de Flor", "novia", "pending"], ["Nonna Pía", "novia", "ok", "quiet"],
  ["Tío Carlos", "novio"], ["Tía Ana", "novio"], ["Abuelo Raúl", "novio", "ok", "quiet"], ["Primo Nico", "novio"],
  ["Madrina Inés", "novio"], ["Tío Óscar", "novio"], ["Tía Bea", "novio", "pending"], ["Prima Gabi", "novio"],
  ["Primo Facu", "novio"], ["Tía Clara", "novio"], ["Primo Santi", "novio", "pending"],
  ["Cami", "amigos"], ["Juli", "amigos"], ["Tomi", "amigos"], ["Fer", "amigos"], ["Lu", "amigos"],
  ["Agus", "amigos"], ["Belu", "amigos", "pending"], ["Rodri", "amigos"], ["Pau", "amigos"], ["Joaco", "amigos"],
  ["Pablo", "trabajo"], ["Sole", "trabajo"], ["Diego", "trabajo"], ["Mica", "trabajo"], ["Vero", "trabajo"],
  ["Martín", "trabajo", "pending"], ["Lali", "trabajo"],
];
export const GUESTS = RAW.map(([name, group, status = "ok", rule], i) => ({ id: `g${i}`, name, group, status, quiet: rule === "quiet" }));
export const byId = Object.fromEntries(GUESTS.map((g) => [g.id, g]));
const idOf = (name) => GUESTS.find((g) => g.name === name).id;

export const INITIAL_RULES = [[idOf("Tío Carlos"), idOf("Tía Marta")], [idOf("Primo Leo"), idOf("Primo Facu")]];
export const makeTables = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, capacity: i < 2 ? 10 : 8 }));
const shortName = (name) => name.replace(/^(Abuela|Abuelo|Tía|Tío|Prima|Primo|Padrino|Madrina|Nonna|Mamá de)\s+/, "");
export const initials = (name) => { const m = /\s\+(\d+)$/.exec(name); return m ? `+${m[1]}` : shortName(name).slice(0, 2); };

export function autoAssign(guests, tables, rules, djTableId) {
  const byIdL = Object.fromEntries(guests.map((g) => [g.id, g]));
  const seats = {};
  const count = Object.fromEntries(tables.map((t) => [t.id, 0]));
  const members = Object.fromEntries(tables.map((t) => [t.id, []]));
  const conflicts = (gid, tid) => rules.some(([a, b]) => (a === gid && members[tid].includes(b)) || (b === gid && members[tid].includes(a)));
  const fits = (g, t) => count[t.id] < t.capacity && !conflicts(g.id, t.id) && !(g.quiet && t.id === djTableId);
  Object.keys(GROUPS).forEach((gk) => {
    guests.filter((g) => g.group === gk).forEach((g) => {
      const sameGroup = tables.filter((t) => members[t.id].some((m) => byIdL[m].group === gk) && fits(g, t));
      const empty = tables.filter((t) => count[t.id] === 0 && fits(g, t));
      const any = tables.filter((t) => fits(g, t));
      const t = sameGroup[0] || empty[0] || any[0];
      if (!t) return;
      seats[g.id] = t.id; count[t.id] += 1; members[t.id].push(g.id);
    });
  });
  return seats;
}

