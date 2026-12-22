import { Product, roomTypes, styles, productInput, Service } from './types'
const [L, B, K, S, D, H, A] = roomTypes
const [M, N, C, T, I, X] = styles
const dry: Product['rooms'] = [L, B, D, S]
const wood = 'Wipe dry and protect from standing water'
const fabric = 'Vacuum weekly and spot clean'
const easy = 'Clean with a soft damp cloth'
const shops = ['Neem House', 'Aangan Living', 'Clay & Loom', 'Forma Works']
export const fixed = (n: number) => 'ae84b4ab-c6a3-415e-8811-' + String(n).padStart(12, '0')
const rows: Product[] = []
function add(
  name: string,
  category: string,
  price: number,
  w: number,
  d: number,
  material: string,
  colour: string,
  styles: string[],
  rooms: Product['rooms'],
  tags: string,
  care: string,
  image: number,
  unit = 'piece'
) {
  rows.push({
    id: fixed(100 + rows.length),
    ...productInput.parse({
      name,
      category,
      price,
      w,
      d,
      material,
      colour,
      styles,
      rooms,
      tags,
      care,
      image,
      unit,
      vendor: shops[rows.length % 4],
      stock: true,
    }),
  })
}
add(
  'Noor linen sofa',
  'Sofa',
  86500,
  220,
  93,
  'Linen on solid wood',
  'Warm ivory',
  [M, N, X],
  [L],
  'durable removable cover pet',
  fabric,
  0
)
add(
  'Moss two-seater',
  'Sofa',
  44500,
  153,
  78,
  'Tight-weave polyester',
  'Olive green',
  [C, M, T],
  [L, S],
  'pet child easy clean compact',
  fabric,
  1
)
add(
  'Mehr coffee table',
  'Table',
  21800,
  112,
  58,
  'Solid walnut wood',
  'Warm brown',
  [M, T, X],
  [L],
  'durable rounded child',
  wood,
  2
)
add(
  'Cane dome pendant',
  'Lighting',
  7200,
  45,
  45,
  'Handwoven rattan',
  'Natural beige',
  [C, T, N],
  dry.concat([K]),
  'bright diffuse',
  fabric,
  3
)
add(
  'Dawn queen platform',
  'Bed',
  67500,
  163,
  213,
  'Walnut wood veneer',
  'Warm walnut',
  [M, T, X],
  [B],
  'durable queen',
  wood,
  4
)
add(
  'Kiran single drawer bed',
  'Bed',
  31000,
  100,
  199,
  'Oak wood laminate',
  'Natural oak',
  [N, C, M],
  [B],
  'storage child compact easy clean',
  easy,
  5
)
add(
  'Mira wardrobe',
  'Storage',
  37400,
  108,
  57,
  'Walnut wood veneer',
  'Dark brown',
  [T, M, X],
  [B],
  'storage durable',
  wood,
  6
)
add(
  'Slim oak shelves',
  'Storage',
  8900,
  58,
  30,
  'Oak wood laminate',
  'Pale oak',
  [N, C, M],
  dry.concat([K]),
  'storage compact easy clean',
  easy,
  7
)
add(
  'Hunar writing desk',
  'Desk',
  25300,
  124,
  58,
  'Sheesham wood',
  'Brown',
  [T, I, X],
  [S, B, L],
  'storage durable work study',
  wood,
  8
)
add(
  'Fern swivel chair',
  'Chair',
  17900,
  62,
  62,
  'Woven fabric and steel',
  'Olive green',
  [X, M, I],
  [S, B],
  'durable work study',
  fabric,
  9
)
add(
  'Pia dining table',
  'Dining table',
  49200,
  127,
  127,
  'Oak wood',
  'Light oak',
  [M, C, N],
  [D, K],
  'durable rounded child',
  wood,
  10
)
add(
  'Jali cane chair',
  'Chair',
  9800,
  45,
  50,
  'Cane and ash wood',
  'Natural beige',
  [T, C, N],
  [D, S, K, A],
  'compact',
  wood,
  11
)
add(
  'Mitti bedside lamp',
  'Lamp',
  3800,
  24,
  24,
  'Terracotta and cotton',
  'Rust cream',
  [T, M, C],
  dry,
  'bright task light',
  fabric,
  12
)
add(
  'Sahil woven rug',
  'Rug',
  12600,
  155,
  215,
  'Jute',
  'Sand beige',
  [C, T, N],
  dry,
  'durable texture',
  fabric,
  13
)
add(
  'Pearl basin & tap',
  'Basin',
  15500,
  52,
  37,
  'Ceramic and brass',
  'White',
  [M, N, T],
  [H],
  'easy clean durable',
  easy,
  14
)
add(
  'Bagh floor cabinet',
  'Cabinet',
  32800,
  100,
  58,
  'Painted marine plywood',
  'Sage green',
  [C, T, X],
  [K],
  'storage easy clean durable',
  easy,
  15
)
add(
  'Linen compact sofa',
  'Sofa',
  32300,
  141,
  72,
  'Cotton blend',
  'Cream',
  [N, C],
  [L],
  'compact',
  fabric,
  0
)
add(
  'Dune nesting table',
  'Table',
  8900,
  65,
  45,
  'Ash wood veneer',
  'Light oak',
  [N, C, I],
  [L, A],
  'compact child',
  wood,
  2
)
add(
  'Reed console',
  'TV unit',
  16400,
  124,
  36,
  'Oak wood veneer',
  'Natural brown',
  [M, X],
  [L],
  'storage',
  wood,
  -1
)
add(
  'Meadow double bed',
  'Bed',
  45500,
  141,
  200,
  'Oak wood veneer',
  'Beige',
  [C, N],
  [B],
  'durable double',
  wood,
  4
)
add(
  'Studio wall desk',
  'Desk',
  11900,
  84,
  42,
  'Laminated wood',
  'Ivory',
  [N, M],
  [S, B],
  'compact work study',
  easy,
  8
)
add(
  'Tara drawer unit',
  'Storage',
  14800,
  67,
  40,
  'Powder-coated steel',
  'White',
  [I, X, M],
  [B, S, H, K, L, D],
  'storage easy clean pet durable',
  easy,
  -1
)
add(
  'Roshni flush LED',
  'Lighting',
  3250,
  30,
  30,
  'Diffusing acrylic',
  'White',
  [M, N, I],
  [...roomTypes],
  'bright easy clean',
  'Professional installation required',
  -1
)
add(
  'Nila ceiling fan',
  'Fan',
  12200,
  122,
  122,
  'Powder-coated steel',
  'White',
  [M, X],
  dry,
  'durable',
  'Confirm ceiling clearance with installer',
  -1
)
add(
  'Cotton voile pair',
  'Curtains',
  5100,
  150,
  6,
  'Washable cotton',
  'Ivory',
  [C, N, M],
  dry,
  'pet easy clean bright',
  'Gentle wash',
  -1,
  'pair'
)
add(
  'Ajrak cushion pair',
  'Decor',
  2800,
  41,
  41,
  'Cotton weave',
  'Indigo blue',
  [T, X],
  dry,
  'child washable easy clean',
  'Wash separately',
  -1,
  'pair'
)
add(
  'Chalk washable emulsion',
  'Paint',
  4200,
  21,
  21,
  'Water-based low sheen',
  'Warm ivory',
  [M, N, C],
  dry.concat([K]),
  'easy clean child pet',
  'Confirm coverage and substrate',
  -1,
  '4 L tin'
)
add(
  'Palm botanical paper',
  'Wallpaper',
  5600,
  53,
  10,
  'Vinyl-faced paper',
  'Sage green',
  [T, X],
  dry,
  'easy clean',
  'Damp wipe, avoid seams',
  -1,
  'roll'
)
add(
  'Stone matte tile',
  'Tiles',
  2450,
  60,
  60,
  'Porcelain',
  'Warm grey',
  [I, M, N],
  [H, K, A, D],
  'durable easy clean',
  'Confirm slip suitability',
  -1,
  'm²'
)
add(
  'Sandy oak plank',
  'Flooring',
  3100,
  122,
  18,
  'Oak effect vinyl',
  'Light oak',
  [C, T, X],
  dry,
  'durable pet easy clean',
  easy,
  -1,
  'm²'
)
add(
  'Plain ceiling board',
  'Ceiling',
  2800,
  122,
  244,
  'Gypsum',
  'White',
  [N, M],
  dry,
  'bright',
  'Dry areas only',
  -1,
  'sheet'
)
add(
  'Haze wall vanity',
  'Basin',
  36700,
  88,
  46,
  'Sealed wood and ceramic',
  'Oak white',
  [C, X],
  [H],
  'storage easy clean',
  easy,
  14
)
add(
  'Lime half cabinet',
  'Cabinet',
  18700,
  57,
  52,
  'Laminate',
  'Sage green',
  [M, N],
  [K],
  'storage compact',
  easy,
  15
)
add(
  'Lattice patio chair',
  'Chair',
  6900,
  43,
  49,
  'Weather-resistant resin',
  'Sand',
  [M, N],
  [A, D],
  'easy clean durable compact',
  easy,
  11
)
add(
  'Courtyard bistro table',
  'Dining table',
  21600,
  78,
  78,
  'Sealed ash wood',
  'Pale wood',
  [C, I],
  [D, K, A],
  'compact rounded',
  wood,
  10
)
add(
  'Brass bar pull',
  'Hardware',
  850,
  16,
  3,
  'Brushed brass',
  'Gold',
  [T, M],
  [K, H, B],
  'durable',
  easy,
  -1
)
add(
  'Panelled door leaf',
  'Door',
  23900,
  89,
  4,
  'Veneered wood',
  'Walnut brown',
  [T, X],
  dry,
  'durable',
  'Confirm opening dimensions on site',
  -1
)
export const products = rows
export const services: Service[] = [
  'Designer',
  'Painter',
  'Electrician',
  'Plumber',
  'Carpenter',
  'Installer',
  'Contractor',
  'Tiler',
].map((name, i) => ({
  id: fixed(200 + i),
  name,
  rate: [3500, 2300, 3100, 3400, 2800, 1800, 4200, 2750][i],
}))
