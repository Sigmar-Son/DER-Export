export const CULTURES = [
  { key: 'bardinger', label: 'Bardinger', male: 'Ein Bardinger', female: 'Eine Bardingerin' },
  { key: 'elb-lindon', label: 'Elben aus Lindon', male: 'Ein Elb aus Lindon', female: 'Eine Elbin aus Lindon' },
  { key: 'hobbit-auenland', label: 'Hobbits aus dem Auenland', male: 'Ein Hobbit aus dem Auenland', female: 'Eine Hobbitine aus dem Auenland' },
  { key: 'mensch-bree', label: 'Menschen aus Bree', male: 'Ein Mensch aus Bree', female: 'Eine Frau aus Bree' },
  { key: 'rohirrim', label: 'Rohirrim', male: 'Ein Rohirrim', female: 'Eine Rohirra' },
  { key: 'waldlaeufer', label: 'Waldläufer des Nordens', male: 'Ein Waldläufer des Nordens', female: 'Eine Waldläuferin des Nordens' },
  { key: 'zwerg-durin', label: 'Zwerge aus Durins Volk', male: 'Ein Zwerg aus Durins Volk', female: 'Eine Zwergin aus Durins Volk' },
];

export const GENERAL_TAG = 'allgemein';

export const culturesForGender = (gender) => (gender ? CULTURES.map(c => (gender === 'weiblich' ? c.female : c.male)) : []);

export const cultureKeyOf = (culture) => CULTURES.find(c => c.male === culture || c.female === culture)?.key || null;

export const cultureTagLabel = (tag) => (tag === GENERAL_TAG || !tag ? 'Allgemein' : CULTURES.find(c => c.key === tag)?.label || tag);
