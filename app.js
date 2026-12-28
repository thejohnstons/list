/* =====================================================================
   Our List: the Johnstons' shopping lists.
   Shared items: households/johnston/shop_items (both of you see them).
   Secret items and the Gifts list: private/{email}/shop_items (only you).
   ===================================================================== */
import * as F from '/family.js';

const $ = s => document.querySelector(s);
const esc = F.esc;
const local = { get(k,d){ try{ const v = localStorage.getItem('ol-'+k); return v===null ? d : JSON.parse(v); }catch(e){ return d; } }, set(k,v){ try{ localStorage.setItem('ol-'+k, JSON.stringify(v)); }catch(e){} } };

/* ---------- Lists, people, shops, aisles ---------- */
const BASE_LISTS = [
  {id:'groceries', n:'Groceries', e:'🥦', pat:'apricot', sub:'Food and cleaning products'},
  {id:'home', n:'Home', e:'🏠', pat:'blush', sub:'Homewares, storage, furniture and decor'},
  {id:'bunnings', n:'Bunnings & DIY', e:'🔨', pat:'sage', sub:'Hardware, garden and fix-it jobs'},
  {id:'clothes', n:'Clothes', e:'👕', pat:'peri', sub:'For each of you, with sizes'},
  {id:'kids', n:'Kids', e:'🧸', pat:'pink', sub:'Toys, school bits and nappies'},
  {id:'gifts', n:'Gifts', e:'🎁', pat:'wine', sub:'Secret: only you can see this', secret:true},
  {id:'wish', n:'Wishlist', e:'✨', pat:'terra', sub:'Save it, wait, then decide', secret:true}
];
// Your own lists: shared ones in shop_meta/lists, secret ones in your private ~shop_meta/lists
let LISTS = BASE_LISTS.slice(), CUSTOM_SHARED = [], CUSTOM_MINE = [];
const LIST_COLOURS = [['pink','Pink'],['blush','Blush'],['terra','Terracotta'],['apricot','Apricot'],['butter','Butter'],['sage','Sage'],['peri','Periwinkle'],['wine','Wine']];
function rebuildLists(){ LISTS.length = 0; LISTS.push(...BASE_LISTS, ...CUSTOM_SHARED.map(l => ({...l, custom:true})), ...CUSTOM_MINE.map(l => ({...l, custom:true, secret:true}))); }
const PEOPLE = [{id:'thea', n:'Thea', e:'🌸'}, {id:'nathan', n:'Nathan', e:'🧢'}, {id:'thomas', n:'Thomas', e:'🦖'}, {id:'belle', n:'Belle', e:'🎀'}];
const SHOPS = ['Woolworths','Coles','ALDI','Bunnings','Kmart','Target','Big W','IKEA','Chemist','Online'];
const SUPERMARKETS = ['Woolworths','Coles','ALDI'];
const SIZE_KEYS = ['Tops','Bottoms','Dresses','Shoes','Undies & socks','PJs','Jacket'];
const AISLES = [
  ['Fruit & veg','🥕',/\b(apple|banana|berr|grape|orange|lemon|lime|mango|pear|peach|plum|melon|kiwi|avocado|tomato|potato|onion|garlic|ginger|carrot|celery|lettuce|spinach|kale|rocket|cucumber|capsicum|zucchini|broccoli|cauli|cabbage|corn|pumpkin|mushroom|herb|parsley|coriander|basil|mint|salad|fruit|veg)/],
  ['Meat & seafood','🥩',/\b(chicken|beef|mince|pork|lamb|sausage|bacon|ham|steak|fish|salmon|tuna|prawn|turkey|chorizo|meat)/],
  ['Dairy & eggs','🥛',/\b(milk|cheese|butter|yoghurt|yogurt|cream|egg|feta|parmesan|mozzarella)/],
  ['Bakery','🍞',/\b(bread|loaf|roll|wrap|tortilla|bun|croissant|muffin|crumpet|sourdough|bagel)/],
  ['Pantry','🥫',/\b(rice|pasta|noodle|flour|sugar|oil|vinegar|sauce|stock|spice|salt|pepper|honey|jam|peanut|oats|cereal|tin|can|beans|lentil|chickpea|coffee|tea|baking|vanilla|cocoa|soy|mayo|mustard|vegemite)/],
  ['Frozen','🧊',/\b(frozen|ice cream|peas|ice)/],
  ['Drinks','🧃',/\b(juice|water|soda|cordial|kombucha|drink)/],
  ['Snacks','🍪',/\b(chips|biscuit|chocolate|crackers|lolly|lollies|snack|bar|popcorn|nuts)/],
  ['Baby & kids','🍼',/\b(nappy|nappies|wipes|formula|pouch|baby)/],
  ['Health & beauty','🧴',/\b(shampoo|conditioner|soap|toothpaste|toothbrush|deodorant|razor|sunscreen|panadol|nurofen|vitamin|tampon|pad|moisturiser|floss|bandaid)/],
  ['Cleaning & household','🧽',/\b(detergent|laundry|bleach|spray|wipes? clean|sponge|dishwash|dish|cleaner|softener|toilet paper|loo paper|paper towel|bin bag|garbage|scrub|mop|foil|cling|baking paper|zip ?lock|sandwich bags?|freezer bags?)/],
  ['Pets','🐶',/\b(dog|pet|kibble|treats?)/]
];
const STORAGE = /\b(storage|tubs?|containers?|baskets?|boxes|organis|drawer|shelf|shelves|hooks?|hangers?)\b/i;
// A typical Woolworths walk: fresh produce at the door, bakery and deli, the middle aisles, then fridges and frozen.
const DEFAULT_ORDER = ['Fruit & veg','Bakery','Meat & seafood','Pantry','Snacks','Drinks','Health & beauty','Baby & kids','Pets','Cleaning & household','Dairy & eggs','Frozen','Other'];
let AISLE_ORDER = DEFAULT_ORDER.slice(), AISLE_MAP = {}, AISLE_ICONS = {};
const normText = t => String(t||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const aisleFor = i => AISLE_MAP[normText(i.text)] || i.aisle || 'Other';
function saveAisles(){ F.put('shop_meta', {id:'aisles', order:AISLE_ORDER, map:AISLE_MAP, icons:AISLE_ICONS}).catch(()=>toast('Couldn’t save the aisles. Check you’re online.')); }
const aisleOf = t => { if(AISLE_MAP[normText(t)]) return AISLE_MAP[normText(t)]; const s = String(t).toLowerCase(); const a = AISLES.find(x => x[2].test(s)); return a ? a[0] : 'Other'; };
const aisleIcon = n => AISLE_ICONS[n] || (AISLES.find(a => a[0]===n) || ['', '🛒'])[1];

/* ---------- State ---------- */
let user = null, shared = [], mine = [], sizes = {}, view = 'home', openList = null, openShop = null, editing = null;
const all = () => [...shared, ...mine.map(i => ({...i, _secret:true}))];
const itemsIn = id => all().filter(i => i.list===id);

/* ---------- Toast and sheet ---------- */
let tT = null;
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(tT); tT = setTimeout(()=>t.hidden = true, 2600); }
let lastFocus = null;
function openSheet(title, html, ready){
  lastFocus = document.activeElement;
  $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; document.body.style.overflow = 'hidden';
  ready && ready($('#sheetBody')); setTimeout(()=>$('#sheetClose').focus(), 30);
}
function closeSheet(){ $('#sheet').hidden = true; document.body.style.overflow = ''; if(lastFocus && lastFocus.focus) lastFocus.focus(); }
$('#sheet').addEventListener('click', e => { if(e.target.id==='sheet' || e.target.closest('#sheetClose')) closeSheet(); });
document.addEventListener('keydown', e => { if(e.key==='Escape' && !$('#sheet').hidden) closeSheet(); });

/* ---------- Saving ---------- */
const colFor = it => it._secret || it.secret ? '~shop_items' : 'shop_items';
function clean(o){ const c = {...o}; delete c._secret; Object.keys(c).forEach(k => c[k]===undefined && delete c[k]); return c; }
function save(it){ F.put(colFor(it), clean(it)).catch(() => toast('Saved on this phone. It will sync when you’re back online.')); }
function drop(it){ F.remove(colFor(it), it.id).catch(()=>{}); }
function parseQuick(text){
  const m = text.trim().match(/^(\d+(?:\.\d+)?)\s*(?:x\s*)?(.+)$/i);
  return m ? {qty:m[1], text:m[2].trim()} : {qty:'', text:text.trim()};
}
function addItem(text, extraIn={}){ let extra = {...extraIn};
  const {qty, text:t} = parseQuick(text); if(!t) return;
  let list = extra.list || 'groceries';
  if(list==='groceries' && STORAGE.test(t)){ list = 'home'; extra = {...extra, list}; setTimeout(()=>toast('That sounds like storage, so it’s gone to Home 🏠'), 50); }
  const it = {id:F.uid('s'), text:t, qty, list, done:false, need:'now', at:Date.now(), by:(user && user.displayName || '').split(' ')[0], ...extra};
  if(list==='groceries' && !it.aisle) it.aisle = aisleOf(t);
  if(LISTS.find(l=>l.id===list && l.secret)) it.secret = true;   // gifts and your own secret lists
  if(it.secret){ it._secret = true; mine.push(it); } else shared.push(it);
  save(it); render();
  // remember for staples
  if(list==='groceries'){ const st = local.get('staples', {}); st[t.toLowerCase()] = (st[t.toLowerCase()]||0)+1; local.set('staples', st); }
}
function toggle(id){ const it = all().find(i=>i.id===id); if(!it) return; it.done = !it.done; it.doneAt = it.done ? Date.now() : null;
  const arr = it._secret ? mine : shared; const i = arr.findIndex(x=>x.id===id); if(i>=0) arr[i] = {...arr[i], done:it.done, doneAt:it.doneAt};
  save(it); render(); }
/* ---------- Stars: pick out what to grab on this trip ---------- */
function toggleStar(id){ const it = all().find(i=>i.id===id); if(!it) return; it.star = !it.star;
  const arr = it._secret ? mine : shared; const i = arr.findIndex(x=>x.id===id); if(i>=0) arr[i] = {...arr[i], star:it.star};
  save(it); render(); }
function clearStars(items){ items.filter(i=>i.star).forEach(it => { it.star = false; const arr = it._secret ? mine : shared, k = arr.findIndex(x=>x.id===it.id); if(k>=0) arr[k] = {...arr[k], star:false}; save(it); });
  starOnly[openList] = false; render(); toast('Stars cleared ✓'); }
const starOnly = {};   // per list: show only the starred items
// Star something as you add it (asked 27 Dec 2026): tap ☆ next to Add. It goes back to ☆ after each item.
let addStar = false;
const takeAddStar = () => { const v = addStar; addStar = false; return v; };
function wireAddStar(sel){ const b = $(sel); if(!b) return;
  b.onmousedown = e => e.preventDefault();   // keeps the keyboard up
  b.onclick = () => { addStar = !addStar; b.textContent = addStar ? '★' : '☆'; b.setAttribute('aria-pressed', addStar); }; }
function clearTicked(items){ const d = items.filter(i=>i.done), st = d.filter(i=>i.standing); d.filter(i=>!i.standing).forEach(drop); st.forEach(comeBack);
  toast(st.length ? `Cleared ✓ ${st.length} always-on item${st.length===1?'':'s'} back on the list 🔁` : 'Cleared ✓'); }
/* ---------- Always-on items (asked for 11 Dec 2026) ----------
   An item marked standing never leaves the list: once it's bought (ticked) and cleared, or a few hours
   after it's ticked, it comes back for the next shop. One with a cycle moves on to the next thing in its
   list each time, e.g. a different emergency-tub item every shop. */
function comeBack(it){
  const upd = {...it, done:false, doneAt:null, star:false};
  if(Array.isArray(it.cycle) && it.cycle.length){ const k = ((+it.cycleIdx||0) + 1) % it.cycle.length;
    upd.cycleIdx = k; upd.text = (it.prefix||'') + it.cycle[k]; if(it.list==='groceries') upd.aisle = (it.cycleAisles||[])[k] || aisleOf(it.cycle[k]); upd.qty = ''; }
  const arr = it._secret ? mine : shared, i = arr.findIndex(x=>x.id===it.id); if(i>=0) arr[i] = upd;
  save(upd);
}
let comeBackT = null;
function standingCheck(){ clearTimeout(comeBackT); comeBackT = setTimeout(() => {   // ticked more than 4 hours ago: back on the list
  all().filter(i => i.standing && i.done && i.doneAt && Date.now() - i.doneAt > 4*3600e3).forEach(comeBack); }, 1500); }
const READY_LIST = [['10 L bottled water','Drinks'],['Tinned tuna or salmon','Pantry'],['Tinned baked beans','Pantry'],['Long-life milk','Pantry'],['AA batteries','Cleaning & household'],['Muesli bars','Snacks'],['Tinned fruit','Pantry'],['Rice crackers','Snacks'],['Kids’ snack pouches','Baby & kids'],['Tinned soup','Pantry'],['Small bag of dry dog food','Pets'],['Hand sanitiser','Health & beauty'],['Bandages and antiseptic cream','Health & beauty'],['P2 masks (for bushfire smoke)','Health & beauty'],['AAA batteries','Cleaning & household'],['Bin bags','Cleaning & household'],['Spare pack of toilet paper','Cleaning & household'],['Sunscreen','Health & beauty'],['Tinned chicken or four-bean mix','Pantry'],['Wet wipes','Baby & kids']];
const READY_CYCLE = READY_LIST.map(x => x[0]), READY_AISLES = READY_LIST.map(x => x[1]);
/* ---------- Thea's present ideas, sent 12 Dec 2026 (✅ = already bought). Added once to her secret Gifts list. ---------- */
const GIFTS_DEC26 = [{"id": "gift-001", "text": "Socks", "forWho": "Nathan"}, {"id": "gift-002", "text": "Knife", "forWho": "Nathan", "done": true}, {"id": "gift-003", "text": "RM Williams", "forWho": "Nathan", "done": true}, {"id": "gift-004", "text": "Sidewood Shiraz", "forWho": "Nathan", "done": true}, {"id": "gift-005", "text": "Hat", "forWho": "Nathan", "done": true}, {"id": "gift-006", "text": "Basketball", "forWho": "Nathan", "done": true}, {"id": "gift-007", "text": "Dalmore whisky", "forWho": "Nathan"}, {"id": "gift-008", "text": "Silicone ring", "forWho": "Nathan", "done": true}, {"id": "gift-009", "text": "Camping stove", "forWho": "Nathan", "done": true}, {"id": "gift-010", "text": "Boots", "forWho": "Nathan", "done": true}, {"id": "gift-011", "text": "The Local Project books", "forWho": "Nathan", "done": true}, {"id": "gift-012", "text": "Lord of the Rings deluxe edition: LOTR", "forWho": "Nathan", "done": true}, {"id": "gift-013", "text": "Lord of the Rings deluxe edition: The Hobbit", "forWho": "Nathan", "done": true}, {"id": "gift-014", "text": "Lord of the Rings deluxe edition: last LOTR book", "forWho": "Nathan"}, {"id": "gift-015", "text": "RM Williams duffle bag", "forWho": "Nathan"}, {"id": "gift-016", "text": "Academy Brand", "forWho": "Nathan"}, {"id": "gift-017", "text": "Ridge wallet", "forWho": "Nathan"}, {"id": "gift-018", "text": "Fisher Space Pen", "forWho": "Nathan", "done": true}, {"id": "gift-019", "text": "PJs", "forWho": "Nathan"}, {"id": "gift-020", "text": "Water flosser", "forWho": "Nathan"}, {"id": "gift-021", "text": "Keepsake box", "forWho": "Thomas & Isabel"}, {"id": "gift-022", "text": "Outdoor play set / mud kitchen / house", "forWho": "Thomas & Isabel", "done": true}, {"id": "gift-023", "text": "Cubby house", "forWho": "Thomas & Isabel", "done": true}, {"id": "gift-024", "text": "Rod Campbell books", "forWho": "Thomas & Isabel"}, {"id": "gift-025", "text": "Rope tyre swing", "forWho": "Thomas & Isabel"}, {"id": "gift-026", "text": "Tent", "forWho": "Thomas & Isabel"}, {"id": "gift-027", "text": "Playing cubes", "forWho": "Thomas & Isabel"}, {"id": "gift-028", "text": "Stepping stones", "forWho": "Thomas & Isabel", "done": true}, {"id": "gift-029", "text": "Connetix (tr c)", "forWho": "Thomas & Isabel", "done": true}, {"id": "gift-030", "text": "Annual zoo pass", "forWho": "Thomas & Isabel"}, {"id": "gift-031", "text": "Merry People boots", "forWho": "Thomas & Isabel"}, {"id": "gift-032", "text": "Theology book", "forWho": "Thomas & Isabel", "link": "https://valorrea.com/products/bible-study-workbook-for-kids"}, {"id": "gift-033", "text": "Ball pit", "forWho": "Thomas & Isabel"}, {"id": "gift-034", "text": "Keepsake box", "forWho": "Thomas"}, {"id": "gift-035", "text": "Yoto", "forWho": "Thomas", "done": true}, {"id": "gift-036", "text": "Possum Play couch", "forWho": "Thomas", "done": true, "link": "https://possumplay.com.au/products/possum-play-couch"}, {"id": "gift-037", "text": "Pillow", "forWho": "Thomas", "done": true}, {"id": "gift-038", "text": "Bus", "forWho": "Thomas", "done": true}, {"id": "gift-039", "text": "Gardening gloves", "forWho": "Thomas", "done": true}, {"id": "gift-040", "text": "Toy camera", "forWho": "Thomas", "link": "https://kiimento.com/en-au"}, {"id": "gift-041", "text": "Toolkit", "forWho": "Thomas", "done": true}, {"id": "gift-042", "text": "Watch", "forWho": "Thomas"}, {"id": "gift-043", "text": "Bike", "forWho": "Thomas"}, {"id": "gift-044", "text": "Keepsake box", "forWho": "Isabel"}, {"id": "gift-045", "text": "Seat", "forWho": "Isabel", "link": "https://ivoryanddeene.com.au/products/dreampod-kids-beanbag-chair-gingham-latte"}, {"id": "gift-046", "text": "Fairy lights for tent", "forWho": "Isabel", "done": true}, {"id": "gift-047", "text": "Pillows for tent", "forWho": "Isabel", "done": true}, {"id": "gift-048", "text": "Yoto", "forWho": "Isabel"}, {"id": "gift-049", "text": "Bike", "forWho": "Isabel"}, {"id": "gift-050", "text": "Car like Thomas’s?", "forWho": "Isabel"}, {"id": "gift-051", "text": "Mortar and pestle", "forWho": "Mamma"}, {"id": "gift-052", "text": "Loop earplugs (dB reducing?)", "forWho": "Mamma"}, {"id": "gift-053", "text": "Gater Co pillow", "forWho": "Mamma"}, {"id": "gift-054", "text": "Cast iron casserole", "forWho": "Mamma"}, {"id": "gift-055", "text": "Dog boarding voucher and a night away", "forWho": "Mamma"}, {"id": "gift-056", "text": "Measuring cups", "forWho": "Mamma"}, {"id": "gift-057", "text": "Puck sucker", "forWho": "Mamma"}, {"id": "gift-058", "text": "Computer", "forWho": "Pappa"}, {"id": "gift-059", "text": "Red wine", "forWho": "Pappa"}, {"id": "gift-060", "text": "Nougat", "forWho": "Pappa"}, {"id": "gift-061", "text": "Amarula", "forWho": "Pappa"}, {"id": "gift-062", "text": "New TV", "forWho": "Pappa"}, {"id": "gift-063", "text": "Nicer guitar", "forWho": "Pappa"}, {"id": "gift-064", "text": "Ford F150", "forWho": "Pappa"}, {"id": "gift-065", "text": "Painting of Droopy", "forWho": "Dawid"}, {"id": "gift-066", "text": "Hat", "forWho": "Dawid", "done": true}, {"id": "gift-067", "text": "Martin guitar", "forWho": "Dawid"}, {"id": "gift-068", "text": "Recording studio voucher", "forWho": "Dawid"}, {"id": "gift-069", "text": "Coffee machine", "forWho": "Dawid"}, {"id": "gift-070", "text": "Food voucher", "forWho": "Dawid"}, {"id": "gift-071", "text": "Something for the van", "forWho": "Dawid"}, {"id": "gift-072", "text": "Face wash and skincare", "forWho": "Dawid"}, {"id": "gift-073", "text": "Pamper voucher", "forWho": "Collette"}, {"id": "gift-074", "text": "Nice restaurant voucher", "forWho": "Collette"}, {"id": "gift-075", "text": "Cleaner / assistant voucher", "forWho": "Collette"}, {"id": "gift-076", "text": "Nice dinnerware set", "forWho": "Collette"}, {"id": "gift-077", "text": "Nice mug set", "forWho": "Collette"}, {"id": "gift-078", "text": "Cruise with the girls", "forWho": "Collette"}, {"id": "gift-079", "text": "White Fox jumper", "forWho": "Maria", "done": true}, {"id": "gift-080", "text": "Nice clothes", "forWho": "Maria"}, {"id": "gift-081", "text": "Pay for an extracurricular activity", "forWho": "Maria"}, {"id": "gift-082", "text": "Nice salon voucher", "forWho": "Maria"}, {"id": "gift-083", "text": "Socks", "forWho": "Maria"}, {"id": "gift-084", "text": "Period kit", "forWho": "Maria"}, {"id": "gift-085", "text": "Day out with us", "forWho": "Maria"}, {"id": "gift-086", "text": "Experiences", "forWho": "Esther"}, {"id": "gift-087", "text": "Good quality pan", "forWho": "Mum", "done": true}, {"id": "gift-088", "text": "Casserole and tea towels", "forWho": "Mum", "done": true}, {"id": "gift-089", "text": "New towels", "forWho": "Mum", "done": true}, {"id": "gift-090", "text": "Mask fragrances", "forWho": "Mum"}, {"id": "gift-091", "text": "Spa voucher", "forWho": "Mum"}, {"id": "gift-092", "text": "Nice dinner", "forWho": "Mum"}, {"id": "gift-093", "text": "Sourdough stuff", "forWho": "Mum"}, {"id": "gift-094", "text": "Water bottles for her and Dad", "forWho": "Mum"}, {"id": "gift-095", "text": "KitchenAid", "forWho": "Mum"}, {"id": "gift-096", "text": "Camera", "forWho": "Dad"}, {"id": "gift-097", "text": "Will & Bear hat", "forWho": "Dad"}, {"id": "gift-098", "text": "Printed version of his book", "forWho": "Dad"}, {"id": "gift-099", "text": "The Ghan experience", "forWho": "Dad"}, {"id": "gift-100", "text": "Cruise with Mum", "forWho": "Dad"}, {"id": "gift-101", "text": "Directionally frozen whisky ice cube tray", "forWho": "Courtney & Rocky"}, {"id": "gift-102", "text": "Papier voucher", "forWho": "Courtney & Rocky"}, {"id": "gift-103", "text": "Coffee beans", "forWho": "Courtney & Rocky"}, {"id": "gift-104", "text": "Mask", "forWho": "Courtney & Rocky"}, {"id": "gift-105", "text": "Memory box for baby", "forWho": "Jared & Tanaya"}, {"id": "gift-106", "text": "Gymshark vouchers", "forWho": "Rhees & Nadia"}, {"id": "gift-107", "text": "Cockle Train voucher for the family", "forWho": "Rhees & Nadia"}, {"id": "gift-108", "text": "Tolkien books", "forWho": "Rhees & Nadia"}, {"id": "gift-109", "text": "KitchenAid", "forWho": "Rhees & Nadia"}, {"id": "gift-110", "text": "King Camp tent", "forWho": "Jane & Lachy"}, {"id": "gift-111", "text": "Coffee subscription", "forWho": "Taylor & Shane"}, {"id": "gift-112", "text": "Noi voucher", "forWho": "Sophie & Marty"}, {"id": "gift-113", "text": "Chefs on Wheels", "forWho": "New baby (ideas I loved)"}, {"id": "gift-114", "text": "Johnson’s baby wash products", "forWho": "New baby (ideas I loved)"}, {"id": "gift-115", "text": "Swaddles", "forWho": "New baby (ideas I loved)"}, {"id": "gift-116", "text": "Treats for Mum and Dad", "forWho": "New baby (ideas I loved)"}, {"id": "gift-117", "text": "Nappies, wipes and treats delivered after the baby", "forWho": "New baby (ideas I loved)"}, {"id": "gift-118", "text": "Flowers", "forWho": "New baby (ideas I loved)"}, {"id": "gift-119", "text": "Clothes for the right season", "forWho": "New baby (ideas I loved)"}, {"id": "gift-120", "text": "Mystery picnic", "forWho": "New baby (ideas I loved)"}, {"id": "gift-121", "text": "Present for older siblings", "forWho": "New baby (ideas I loved)"}, {"id": "gift-122", "text": "Quiet book", "forWho": "New baby (ideas I loved)", "link": "https://tinybusy.com/products/bb1"}, {"id": "gift-123", "text": "(ideas to come)", "forWho": "House warming"}];
// Only added when Thea opens the app with ?addgifts=dec26 (so they land in her own secret list, never Nathan's)
async function giftsFromLink(){
  const q = new URLSearchParams(location.search); if(q.get('addgifts')!=='dec26') return;
  q.delete('addgifts'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  await giftsOnce(); toast('🎁 Your present ideas are in your secret Gifts list'); go('list', 'gifts');
}
async function giftsOnce(){
  try{ if(await F.getOne('~shop_meta', 'preload-gifts-dec26')) return toast('Your present ideas are already in Gifts ✓');
    const have = new Set(mine.map(i => i.id));
    for(const g of GIFTS_DEC26) if(!have.has(g.id)) await F.put('~shop_items', {qty:'', list:'gifts', need:'now', at:Date.now(), by:'Thea', secret:true, done:false, ...g, ...(g.done ? {doneAt:Date.now()} : {})});
    await F.put('~shop_meta', {id:'preload-gifts-dec26', at:Date.now()});
  }catch(e){ /* try again next time */ }
}
async function standingOnce(){
  try{ if(await F.getOne('shop_meta', 'preload-standing-1')) return;
    const have = new Set(shared.map(i => i.id)), by = 'Thea';
    if(!have.has('stand-cash')) await F.put('shop_items', {id:'stand-cash', text:'$10 cash out', qty:'', list:'groceries', aisle:'Other', done:false, need:'now', at:Date.now(), by, standing:true, note:'At the checkout, for the emergency cash stash 💵'});
    if(!have.has('stand-ready')) await F.put('shop_items', {id:'stand-ready', text:'Emergency tub: '+READY_CYCLE[0], prefix:'Emergency tub: ', cycle:READY_CYCLE, cycleAisles:READY_AISLES, cycleIdx:0, qty:'', list:'groceries', aisle:READY_AISLES[0], done:false, need:'now', at:Date.now(), by, standing:true, note:'Goes in the emergency tub, not the pantry 🛡️ A different one each shop.'});
    await F.put('shop_meta', {id:'preload-standing-1', at:Date.now()});
  }catch(e){ /* try again next time */ }
}

/* =====================================================================
   VIEWS
   ===================================================================== */
function render(){
  if(!user) return;
  const ae = document.activeElement, keepId = ae && ae.id && ae.tagName==='INPUT' && !ae.closest('#sheet') ? ae.id : null, sel = keepId ? [ae.selectionStart, ae.selectionEnd, ae.value] : null;
  renderInner();
  if(keepId){ const el = document.getElementById(keepId); if(el){ el.value = sel[2]; el.focus({preventScroll:true}); try{ el.setSelectionRange(sel[0], sel[1]); }catch(e){} } }
}
function renderInner(){
  ['home','list','shop','sizes'].forEach(v => $('#v-'+v).hidden = v!==view);
  if(view==='home') renderHome(); else if(view==='list') renderList(); else if(view==='shop') renderShop(); else renderSizes();
}
function go(v, extra){ view = v; if(v==='list') openList = extra; if(v==='shop') openShop = extra; render(); window.scrollTo(0,0); history.replaceState(null, '', '#'+v+(extra?'-'+extra:'')); }

function renderHome(){
  const first = (user.displayName||'').split(' ')[0];
  const now = all().filter(i=>!i.done && i.need==='now' && i.list!=='gifts' && i.list!=='wish').length;
  const shopCounts = SHOPS.map(s => [s, forShop(s).filter(i=>!i.done).length]).filter(x=>x[1]);
  $('#v-home').innerHTML = `<div class="home"><div>
    <p class="hello">Hey ${esc(first||'there')} ✿</p>
    <p class="sum">${now ? `${now} thing${now===1?'':'s'} to get soon` : 'All stocked up ✨'}</p>
    <form class="quick" id="qaForm" autocomplete="off"><label class="sr" for="qa">Quick add to groceries</label><input id="qa" placeholder="Add to groceries… e.g. 2 milk"><button type="button" class="qstar" id="qaStar" aria-pressed="${addStar}" aria-label="Star it as you add it" title="Star it as you add it">${addStar ? '★' : '☆'}</button><button class="btn" type="submit">Add</button></form>
    ${staplesHTML()}
    <h2 class="sec">Lists</h2>
    <div class="tiles">${LISTS.map(l => { const items = itemsIn(l.id), left = items.filter(i=>!i.done).length;
      return `<button type="button" class="tile c-${l.pat}" data-list="${l.id}"><span class="te">${l.e}</span><span><b>${esc(l.n)}</b><br><span class="tc">${left ? left+(l.id==='wish' ? ' saved' : l.custom && !l.shop ? ' to do' : ' to get') : 'nothing yet'}</span></span>${l.secret?'<span class="lock" aria-label="Secret">🔒</span>':''}</button>`; }).join('')}
      <button type="button" class="tile tile-new" id="newList"><span class="te">＋</span><span><b>New list</b><br><span class="tc">make your own</span></span></button></div>
  </div><aside class="side">
    <div class="panel"><h2 class="sec" style="margin-top:0">Out and about? Shop by store</h2>
    <div class="shops">${SHOPS.map(s => { const n = (shopCounts.find(x=>x[0]===s)||[0,0])[1]; return `<button type="button" class="shopchip ${n?'has':''}" data-shop="${esc(s)}">${esc(s)}${n?` <span>${n}</span>`:''}</button>`; }).join('')}</div>
    <p class="note" style="margin:14px 0 0">Shared with Nathan, live. 🔒 Secret items and your Gifts list are only on your account.</p></div>
  </aside></div>`;
  $('#newList').onclick = () => listSheet(null);
  wireAddStar('#qaStar');
  $('#qaForm').onsubmit = e => { e.preventDefault(); const v = $('#qa').value; if(!v.trim()) return; const st = takeAddStar(); addItem(v, st ? {star:true} : {}); $('#qa').value=''; $('#qa').focus(); toast(st ? 'Added and starred ★' : 'Added ✓'); };
}
function staplesHTML(){
  const st = Object.entries(local.get('staples', {})).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  const onList = new Set(itemsIn('groceries').filter(i=>!i.done).map(i=>i.text.toLowerCase()));
  const pick = st.filter(t=>!onList.has(t)).slice(0, 8);
  return pick.length ? `<div class="staples" aria-label="Your staples"><span class="note">Staples:</span>${pick.map(t=>`<button type="button" class="pill" data-staple="${esc(t)}">＋ ${esc(t)}</button>`).join('')}</div>` : '';
}
function itemRow(i, opts={}){
  const today = new Date().toISOString().slice(0,10), dueTxt = i.due ? `<span style="color:${i.due < today && !i.done ? '#C0392B' : 'inherit'}">${i.due < today && !i.done ? 'overdue · ' : 'due '}${new Date(i.due+'T00:00').toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric'})}</span>` : '';
  const meta = [i.qty ? `×${esc(i.qty)}` : '', opts.showList ? esc((LISTS.find(l=>l.id===i.list)||{n:''}).n) : '', i.person ? esc((PEOPLE.find(p=>p.id===i.person)||{n:i.person}).n) : '', i.forWho ? 'for '+esc(i.forWho) : '', i.size ? 'size '+esc(i.size) : '', i.price ? '$'+esc(i.price) : '', i.need==='sometime' ? 'sometime' : '', (i.shops||[]).length && !opts.hideShops ? esc(i.shops.join(', ')) : ''].filter(Boolean).join(' · ');
  return `<div class="row-i ${i.done?'done':''} ${i.star && !i.done?'starred':''}"><button type="button" class="tick" data-tick="${i.id}" aria-pressed="${!!i.done}" aria-label="${i.done?'Untick':'Tick'} ${esc(i.text)}">${i.done?'✓':''}</button>
    <button type="button" class="it" data-edit="${i.id}"><b>${esc(i.text)}${i._secret?' <span aria-label="Secret">🔒</span>':''}${i.standing?' <span title="Always on the list" aria-label="Always on the list">🔁</span>':''}</b>${i.standing && Array.isArray(i.cycle) && i.cycle.length ? `<span>next shop: ${esc(i.cycle[((+i.cycleIdx||0)+1)%i.cycle.length])}</span>` : ''}${meta?`<span>${meta}</span>`:''}${i.note?`<span class="nt" style="white-space:pre-line">${esc(i.note)}</span>`:''}${dueTxt?`<span>${dueTxt}</span>`:''}</button>
    ${i.link ? `<a class="lk" href="${esc(i.link)}" target="_blank" rel="noopener" aria-label="Open link for ${esc(i.text)}">🔗</a>` : ''}${i.done ? '' : `<button type="button" class="star" data-star="${i.id}" aria-pressed="${!!i.star}" aria-label="${i.star?'Unstar':'Star'} ${esc(i.text)}">${i.star?'★':'☆'}</button>`}</div>`;
}
function groupHTML(title, items, opts){ return items.length ? `<div class="grp-wrap"><h3 class="grp">${title}</h3><div class="card">${items.map(i=>itemRow(i, opts)).join('')}</div></div>` : ''; }
function trolley(items){ const d = items.filter(i=>i.done), g = view==='list' && openList==='gifts'; return d.length ? `<h3 class="grp">${g ? 'Bought ✓' : 'In the trolley 🛒'} <button type="button" class="link" id="clearT">Clear ${d.length}</button></h3><div class="card dim">${d.map(i=>itemRow(i)).join('')}</div>` : ''; }

function renderList(){
  const l = LISTS.find(x=>x.id===openList) || LISTS[0], items = itemsIn(l.id), allOpen = items.filter(i=>!i.done);
  if(l.id==='wish') return renderWish(l);
  const starred = allOpen.filter(i=>i.star), onlyStars = !!starOnly[l.id] && starred.length > 0;
  const open = onlyStars ? starred : allOpen;
  const starBar = starred.length ? `<div class="starbar"><button type="button" class="pill" id="starOnly" aria-pressed="${onlyStars}">${onlyStars ? '★ Showing starred only' : '★ Just the starred'} (${starred.length})</button>${onlyStars ? `<button type="button" class="link" id="starAll">Show everything (${allOpen.length})</button>` : ''}<button type="button" class="link" id="starClear">Clear stars</button></div>` : (allOpen.length ? '<p class="note starhint">Tip: tap ☆ to star what you’re grabbing on this trip.</p>' : '');
  let body = '';
  if(l.id==='groceries'){ const used = [...new Set(open.map(aisleFor))], ais = [...AISLE_ORDER, ...used.filter(a => !AISLE_ORDER.includes(a))];
    body = ais.map(a => groupHTML(`${aisleIcon(a)} ${esc(a)}`, open.filter(i=>aisleFor(i)===a))).join(''); }
  else if(l.id==='clothes' || l.id==='kids'){ const ppl = l.id==='kids' ? PEOPLE.filter(p=>['thomas','belle'].includes(p.id)) : PEOPLE;
    body = ppl.map(p => groupHTML(`${p.e} ${p.n}${l.id==='clothes' && sizes[p.id] ? ` <button type="button" class="link" data-sizes="${p.id}">sizes</button>` : ''}`, open.filter(i=>i.person===p.id))).join('') + groupHTML('Everyone', open.filter(i=>!ppl.some(p=>p.id===i.person))); }
  else if(l.id==='gifts'){ const who = [...new Set(open.map(i=>i.forWho||'Someone'))].sort(); body = who.map(w => groupHTML(`🎁 For ${esc(w)}`, open.filter(i=>(i.forWho||'Someone')===w))).join(''); }
  else body = groupHTML('Need now', open.filter(i=>i.need!=='sometime')) + groupHTML('Sometime', open.filter(i=>i.need==='sometime'));
  $('#v-list').innerHTML = `<div class="bar"><button type="button" class="back" data-go="home">← Lists</button></div>
    <header class="lhead c-${l.pat}"><span class="te">${l.e}</span><div><h1>${esc(l.n)}</h1><p>${esc(l.sub)}</p></div></header>
    ${l.secret ? `<p class="secret">🔒 Only you can see this list.${l.id==='gifts' ? ' Nathan has his own.' : ''}</p>` : ''}
    ${l.custom ? `<button type="button" class="link" id="editList" style="margin:8px 0 0">✏️ Edit list</button>` : ''}
    <form class="quick" id="laForm" autocomplete="off"><label class="sr" for="la">Add to ${esc(l.n)}</label><input id="la" placeholder="${l.id==='gifts'?'Gift idea…':'Add an item…'}">${l.id==='clothes'||l.id==='kids' ? `<select id="lp" aria-label="Who for">${(l.id==='kids'?PEOPLE.filter(p=>['thomas','belle'].includes(p.id)):PEOPLE).map(p=>`<option value="${p.id}">${p.e} ${p.n}</option>`).join('')}</select>` : ''}${l.id==='gifts' ? '<input id="lw" placeholder="For…" style="max-width:110px">' : ''}<button type="button" class="qstar" id="laStar" aria-pressed="${addStar}" aria-label="Star it as you add it" title="Star it as you add it">${addStar ? '★' : '☆'}</button><button class="btn" type="submit">Add</button></form>
    ${l.id==='clothes' ? '<button type="button" class="link" data-go="sizes" style="margin:6px 0 0">👟 Everyone’s sizes</button>' : ''}
    ${l.id==='groceries' ? '<div style="display:flex;gap:16px;flex-wrap:wrap;margin:6px 0 0"><button type="button" class="link" id="arrangeAisles">↕︎ Arrange and add aisles</button><a class="link" href="/mealplanner/#shop" style="text-decoration:none">🍽️ Meal planner list ›</a></div>' : ''}
    ${starBar}${body ? `<div class="groups">${body}</div>` : '<p class="empty">Nothing here yet. Add the first thing above ✨</p>'}${trolley(items)}`;
  $('#laForm').onsubmit = e => { e.preventDefault(); const v = $('#la').value; if(!v.trim()) return;
    const extra = {list:l.id}; const lp = $('#lp'); if(lp) extra.person = lp.value; const lw = $('#lw'); if(lw && lw.value.trim()) extra.forWho = lw.value.trim();
    if(extra.person && sizes[extra.person] && l.id==='clothes'){ /* size filled in from the item sheet */ }
    const st = takeAddStar(); if(st) extra.star = true;
    addItem(v, extra); $('#la').value=''; $('#la').focus(); if(st) toast('Added and starred ★'); };
  wireAddStar('#laStar');
  const ct = $('#clearT'); if(ct) ct.onclick = () => clearTicked(items);
  const so = $('#starOnly'); if(so) so.onclick = () => { starOnly[l.id] = !onlyStars; render(); };
  const sa = $('#starAll'); if(sa) sa.onclick = () => { starOnly[l.id] = false; render(); };
  const sc = $('#starClear'); if(sc) sc.onclick = () => clearStars(allOpen);
  const ar = $('#arrangeAisles'); if(ar) ar.onclick = aislesSheet;
  const el = $('#editList'); if(el) el.onclick = () => listSheet(l.id);
}
/* ---------- Your own lists ---------- */
function listSheet(id){
  const l = id ? LISTS.find(x => x.id===id) : {n:'', e:'📝', pat:'blush', secret:false};
  openSheet(id ? 'Edit list' : 'New list', `<label class="l" for="ln">Name</label><input class="f" id="ln" value="${esc(l.n)}" placeholder="e.g. Honey Do List, Christmas, Camping">
    <div class="g2"><div><label class="l" for="le">Emoji</label><input class="f" id="le" value="${esc(l.e)}" maxlength="4"></div>
    <div><label class="l" for="ls">Short description</label><input class="f" id="ls" value="${esc(l.sub||'')}" placeholder="optional"></div></div>
    <p class="l">Colour</p><div class="chips">${LIST_COLOURS.map(([k,n]) => `<button type="button" class="pill c-${k}" data-lc="${k}" aria-pressed="${l.pat===k}" aria-label="${n}" style="min-width:44px">${l.pat===k?'✓':'&nbsp;'}</button>`).join('')}</div>
    ${id ? `<p class="note" style="margin-top:12px">${l.secret ? '🔒 Secret: only you can see this list.' : '👫 Shared with Nathan.'}</p>` : `<div class="chips" style="margin-top:12px"><button type="button" class="pill" data-ls="shared" aria-pressed="true">👫 Shared with Nathan</button><button type="button" class="pill" data-ls="secret" aria-pressed="false">🔒 Only me</button></div>`}
    <div class="g2" style="margin-top:16px"><button class="btn" id="lsave" type="button">${id ? 'Save' : 'Create list'}</button>${id ? '<button class="btn line" id="ldel" type="button">Delete list</button>' : ''}</div>`, b => {
    let pat = l.pat, secret = !!l.secret;
    b.querySelectorAll('[data-lc]').forEach(x => x.onclick = () => { pat = x.dataset.lc; b.querySelectorAll('[data-lc]').forEach(y => { y.setAttribute('aria-pressed', String(y===x)); y.innerHTML = y===x ? '✓' : '&nbsp;'; }); });
    b.querySelectorAll('[data-ls]').forEach(x => x.onclick = () => { secret = x.dataset.ls==='secret'; b.querySelectorAll('[data-ls]').forEach(y => y.setAttribute('aria-pressed', String(y===x))); });
    b.querySelector('#lsave').onclick = async () => {
      const n = b.querySelector('#ln').value.trim(); if(!n){ toast('Give the list a name first.'); return; }
      const def = {id: id || ('L' + Date.now().toString(36)), n, e: b.querySelector('#le').value.trim() || '📝', sub: b.querySelector('#ls').value.trim() || (secret ? 'Only you can see this' : 'Shared with Nathan'), pat};
      const arr = (id ? l.secret : secret) ? CUSTOM_MINE : CUSTOM_SHARED, i = arr.findIndex(x => x.id===def.id);
      if(i >= 0) arr[i] = def; else arr.push(def);
      rebuildLists(); render();
      try{ await F.put((id ? l.secret : secret) ? '~shop_meta' : 'shop_meta', {id:'lists', custom:arr}); }catch(e){ toast('Couldn’t save the list. Check you’re online.'); }
      closeSheet(); if(!id) go('list', def.id); toast(id ? 'Saved ✓' : `${n} created ✓`);
    };
    const del = b.querySelector('#ldel'); if(del) del.onclick = async () => {
      const items = itemsIn(id); if(!confirm(`Delete “${l.n}”${items.length ? ` and its ${items.length} item${items.length===1?'':'s'}` : ''}?`)) return;
      items.forEach(drop); const arr = l.secret ? CUSTOM_MINE : CUSTOM_SHARED, i = arr.findIndex(x => x.id===id); if(i >= 0) arr.splice(i, 1);
      rebuildLists(); try{ await F.put(l.secret ? '~shop_meta' : 'shop_meta', {id:'lists', custom:arr}); if(id==='honeydo') await F.put('shop_meta', {id:'preload-honeydo', at:Date.now(), deleted:true}); }catch(e){}
      closeSheet(); go('home'); toast('List deleted');
    };
  });
}
/* ---------- Arrange aisles: drag (or ↑ ↓) into your store's order, rename, add, remove ---------- */
function aislesSheet(){
  const counts = {}; itemsIn('groceries').filter(i=>!i.done).forEach(i => { const a = aisleFor(i); counts[a] = (counts[a]||0)+1; });
  openSheet('Aisles', `<p class="note" style="margin-top:0">Starts in a typical Woolworths order, but every store differs. Hold and drag ⠿ (or use ↑ ↓) to match your shop. Saved for both of you.</p>
    <div id="aisleList">${AISLE_ORDER.map((a,i) => `<div class="arow" data-ai="${i}"><span class="grip" aria-hidden="true">⠿</span><span class="an">${aisleIcon(a)} ${esc(a)}${counts[a] ? ` <span class="note">· ${counts[a]}</span>` : ''}</span>
      <span class="aact"><button type="button" class="pill" data-up="${i}" aria-label="Move ${esc(a)} up" ${i===0?'disabled':''}>↑</button><button type="button" class="pill" data-down="${i}" aria-label="Move ${esc(a)} down" ${i===AISLE_ORDER.length-1?'disabled':''}>↓</button><button type="button" class="pill" data-ren="${i}" aria-label="Rename ${esc(a)}">✏️</button>${a!=='Other' ? `<button type="button" class="pill" data-del="${i}" aria-label="Remove ${esc(a)}">✕</button>` : ''}</span></div>`).join('')}</div>
    <form id="addAisle" class="quick" style="margin-top:14px" autocomplete="off"><label class="sr" for="newAisle">New aisle</label><input id="newAisle" placeholder="New aisle, e.g. International foods"><button class="btn" type="submit">Add</button></form>
    <button type="button" class="link" id="resetAisles">Reset to the Woolworths order</button>`, b => {
    const move = (from, to) => { if(to<0 || to>=AISLE_ORDER.length || from===to) return; const [x] = AISLE_ORDER.splice(from,1); AISLE_ORDER.splice(to,0,x); saveAisles(); aislesSheet(); render(); };
    b.querySelectorAll('[data-up]').forEach(x => x.onclick = () => move(+x.dataset.up, +x.dataset.up-1));
    b.querySelectorAll('[data-down]').forEach(x => x.onclick = () => move(+x.dataset.down, +x.dataset.down+1));
    b.querySelectorAll('[data-ren]').forEach(x => x.onclick = () => { const i = +x.dataset.ren, old = AISLE_ORDER[i], nw = (prompt('Rename this aisle', old)||'').trim();
      if(!nw || nw===old || AISLE_ORDER.includes(nw)) return; AISLE_ORDER[i] = nw; if(AISLE_ICONS[old]) { AISLE_ICONS[nw] = AISLE_ICONS[old]; delete AISLE_ICONS[old]; } else AISLE_ICONS[nw] = aisleIcon(old);
      Object.keys(AISLE_MAP).forEach(k => { if(AISLE_MAP[k]===old) AISLE_MAP[k] = nw; });
      itemsIn('groceries').filter(it => it.aisle===old).forEach(it => save({...it, aisle:nw})); saveAisles(); aislesSheet(); render(); });
    b.querySelectorAll('[data-del]').forEach(x => x.onclick = () => { const i = +x.dataset.del, a = AISLE_ORDER[i]; if(!confirm(`Remove “${a}”? Its items move to Other.`)) return;
      AISLE_ORDER.splice(i,1); Object.keys(AISLE_MAP).forEach(k => { if(AISLE_MAP[k]===a) delete AISLE_MAP[k]; }); itemsIn('groceries').filter(it => it.aisle===a).forEach(it => save({...it, aisle:'Other'})); saveAisles(); aislesSheet(); render(); });
    b.querySelector('#addAisle').onsubmit = e => { e.preventDefault(); const n = b.querySelector('#newAisle').value.trim(); if(!n || AISLE_ORDER.includes(n)) return;
      AISLE_ORDER.splice(Math.max(0, AISLE_ORDER.indexOf('Other')), 0, n); AISLE_ICONS[n] = '🛒'; saveAisles(); aislesSheet(); render(); setTimeout(() => { const f = $('#newAisle'); if(f) f.focus(); }, 30); };
    b.querySelector('#resetAisles').onclick = () => { if(!confirm('Put the aisles back in the Woolworths order? (Your own aisles stay, just before Other.)')) return;
      const extra = AISLE_ORDER.filter(a => !DEFAULT_ORDER.includes(a)); AISLE_ORDER = [...DEFAULT_ORDER.slice(0,-1), ...extra, 'Other']; saveAisles(); aislesSheet(); render(); };
    // hold and drag the ⠿ rows (touch or mouse)
    const rows = [...b.querySelectorAll('.arow')];
    rows.forEach(row => {
      let timer = null, dragging = false, sy = 0, ghostY = 0; const from = +row.dataset.ai;
      const targetIndex = y => { let idx = rows.length - 1; for(let k=0; k<rows.length; k++){ const r = rows[k].getBoundingClientRect(); if(y < r.top + r.height/2){ idx = k; break; } } return idx > from ? idx - (y > rows[rows.length-1].getBoundingClientRect().bottom ? 0 : 1) : idx; };
      const lift = () => { dragging = true; row.classList.add('lifted'); if(navigator.vibrate) navigator.vibrate(25); };
      const follow = y => { row.style.transform = `translateY(${y - sy}px)`; const t = targetIndex(y); rows.forEach((r,k) => r.classList.toggle('drop-here', k===t && k!==from)); ghostY = y; };
      const drop = () => { row.classList.remove('lifted'); row.style.transform = ''; rows.forEach(r => r.classList.remove('drop-here')); dragging = false; move(from, targetIndex(ghostY)); };
      const grip = row.querySelector('.grip');
      [row, grip].forEach(el => el.addEventListener('touchstart', e => { if(e.target.closest('button')) return; sy = ghostY = e.touches[0].clientY; timer = setTimeout(lift, el===grip ? 60 : 280); }, {passive:true}));
      row.addEventListener('touchmove', e => { if(dragging){ e.preventDefault(); follow(e.touches[0].clientY); } else if(Math.abs(e.touches[0].clientY - sy) > 8) clearTimeout(timer); }, {passive:false});
      row.addEventListener('touchend', () => { clearTimeout(timer); if(dragging) drop(); });
      row.addEventListener('mousedown', e => { if(e.target.closest('button')) return; sy = ghostY = e.clientY; timer = setTimeout(lift, 200);
        const mm = ev => { if(dragging){ ev.preventDefault(); follow(ev.clientY); } }; const mu = () => { clearTimeout(timer); document.removeEventListener('mousemove', mm); document.removeEventListener('mouseup', mu); if(dragging) drop(); };
        document.addEventListener('mousemove', mm); document.addEventListener('mouseup', mu); });
    });
  });
}
function forShop(s){
  return all().filter(i => i.list!=='gifts' || i._secret).filter(i => (i.shops||[]).includes(s) || (SUPERMARKETS.includes(s) && i.list==='groceries' && !(i.shops||[]).length));
}
function renderShop(){
  const s = openShop, items = forShop(s), open = items.filter(i=>!i.done);
  const byList = LISTS.map(l => groupHTML(`${l.e} ${l.n}`, open.filter(i=>i.list===l.id), {hideShops:true})).join('');
  $('#v-shop').innerHTML = `<div class="bar"><button type="button" class="back" data-go="home">← Lists</button></div>
    <header class="lhead c-pink"><span class="te">🏪</span><div><h1>${esc(s)}</h1><p>Everything to grab here, from every list</p></div></header>
    ${SUPERMARKETS.includes(s) ? '<p class="note">Includes all groceries that aren’t tagged for a particular shop.</p>' : ''}
    ${byList ? `<div class="groups">${byList}</div>` : '<p class="empty">Nothing tagged for this shop yet.</p>'}${trolley(items)}`;
  const ct = $('#clearT'); if(ct) ct.onclick = () => clearTicked(items);
}
function renderSizes(){
  $('#v-sizes').innerHTML = `<div class="bar"><button type="button" class="back" data-list="clothes">← Clothes</button></div>
    <header class="lhead c-peri"><span class="te">👟</span><div><h1>Sizes</h1><p>Never guess in the shop again</p></div></header>
    ${PEOPLE.map(p => `<div class="card" style="margin-top:12px"><b>${p.e} ${p.n}</b><div class="sizes">${SIZE_KEYS.map(k => `<label><span>${k}</span><input data-size="${p.id}|${k}" value="${esc((sizes[p.id]||{})[k]||'')}" placeholder="–"></label>`).join('')}</div>${sizes[p.id] && sizes[p.id].at ? `<p class="note">Updated ${new Date(sizes[p.id].at).toLocaleDateString('en-AU')}</p>` : ''}</div>`).join('')}
    <p class="note" style="margin-top:10px">Kids grow fast, so check these each season.</p>`;
  document.querySelectorAll('[data-size]').forEach(inp => inp.onchange = () => { const [pid, k] = inp.dataset.size.split('|'); const cur = {...(sizes[pid]||{}), [k]: inp.value.trim(), at:Date.now()};
    sizes[pid] = cur; F.put('shop_sizes', {id:pid, ...cur}).catch(()=>{}); toast('Size saved ✓'); });
}

/* ---------- Item sheet ---------- */
function editSheet(id){
  const it = all().find(i=>i.id===id); if(!it) return;
  const l = LISTS.find(x=>x.id===it.list);
  openSheet('Edit item', `<label class="l" for="e-t">Item</label><input class="f" id="e-t" value="${esc(it.text)}">
    <div class="g2"><div><label class="l" for="e-q">How many</label><input class="f" id="e-q" value="${esc(it.qty||'')}" placeholder="e.g. 2"></div>
      <div><label class="l" for="e-l">List</label><select class="f" id="e-l">${LISTS.map(x=>`<option value="${x.id}" ${x.id===it.list?'selected':''}>${x.e} ${esc(x.n)}</option>`).join('')}</select></div></div>
    ${it.list==='groceries' ? `<label class="l" for="e-a">Aisle</label><select class="f" id="e-a">${[...new Set([...AISLE_ORDER, aisleFor(it)])].map(a=>`<option ${a===aisleFor(it)?'selected':''}>${esc(a)}</option>`).join('')}<option value="__new">＋ New aisle…</option></select><p class="note" style="margin:4px 0 0">Changing the aisle is remembered for next time.</p>` : ''}
    ${['clothes','kids'].includes(it.list) ? `<div class="g2"><div><label class="l" for="e-p">Who for</label><select class="f" id="e-p"><option value="">Everyone</option>${PEOPLE.map(p=>`<option value="${p.id}" ${p.id===it.person?'selected':''}>${p.e} ${p.n}</option>`).join('')}</select></div><div><label class="l" for="e-s">Size</label><input class="f" id="e-s" value="${esc(it.size || '')}" placeholder="${it.person && sizes[it.person] ? 'e.g. '+esc(Object.entries(sizes[it.person]).filter(([k])=>k!=='at').map(([k,v])=>v).filter(Boolean)[0]||'') : ''}"></div></div>` : ''}
    ${it.list==='gifts' ? `<div class="g2"><div><label class="l" for="e-w">For</label><input class="f" id="e-w" value="${esc(it.forWho||'')}"></div><div><label class="l" for="e-pr">Price ($)</label><input class="f" id="e-pr" inputmode="decimal" value="${esc(it.price||'')}"></div></div>` : ''}
    ${it.list!=='groceries' ? `<label class="l" for="e-due">Due date (optional)</label><input class="f" id="e-due" type="date" value="${esc(it.due||'')}">` : ''}
    <label class="l" for="e-k">Link</label><input class="f" id="e-k" type="url" value="${esc(it.link||'')}" placeholder="Paste a link to the exact one">
    <label class="l" for="e-n">Notes</label><textarea class="f" id="e-n" rows="2" placeholder="Colour, brand, where you saw it…">${esc(it.note||'')}</textarea>
    <p class="l">Where to buy it</p><div class="chips">${SHOPS.map(s=>`<button type="button" class="pill" data-eshop="${esc(s)}" aria-pressed="${(it.shops||[]).includes(s)}">${esc(s)}</button>`).join('')}</div>
    <p class="l">When</p><div class="chips"><button type="button" class="pill" data-need="now" aria-pressed="${it.need!=='sometime'}">Need now</button><button type="button" class="pill" data-need="sometime" aria-pressed="${it.need==='sometime'}">Sometime</button></div>
    ${l && l.secret ? '<p class="secret" style="margin-top:12px">🔒 Gifts are always secret.</p>' : `<div class="chips" style="margin-top:12px"><button type="button" class="pill" id="e-sec" aria-pressed="${!!it._secret}">🔒 Secret (only me)</button></div>`}
    <div class="chips" style="margin-top:12px"><button type="button" class="pill" id="e-st" aria-pressed="${!!it.standing}">🔁 Always on the list (comes back after you buy it)</button></div>
    <div class="g2" style="margin-top:16px"><button class="btn" id="e-save" type="button">Save</button><button class="btn line" id="e-del" type="button">Delete</button></div>`, b => {
    const stb = b.querySelector('#e-st'); if(stb) stb.onclick = () => stb.setAttribute('aria-pressed', String(stb.getAttribute('aria-pressed')!=='true'));
    b.querySelectorAll('[data-eshop]').forEach(x => x.onclick = () => x.setAttribute('aria-pressed', String(x.getAttribute('aria-pressed')!=='true')));
    const aSel = b.querySelector('#e-a'); if(aSel) aSel.onchange = () => { if(aSel.value !== '__new') return; const n = (prompt('Name the new aisle')||'').trim(); if(!n){ aSel.value = aisleFor(it); return; }
      if(!AISLE_ORDER.includes(n)){ AISLE_ORDER.splice(Math.max(0, AISLE_ORDER.indexOf('Other')), 0, n); AISLE_ICONS[n] = '🛒'; saveAisles(); }
      const o = document.createElement('option'); o.textContent = n; aSel.insertBefore(o, aSel.querySelector('[value="__new"]')); aSel.value = n; };
    b.querySelectorAll('[data-need]').forEach(x => x.onclick = () => b.querySelectorAll('[data-need]').forEach(y => y.setAttribute('aria-pressed', String(y===x))));
    const sec = b.querySelector('#e-sec'); if(sec) sec.onclick = () => sec.setAttribute('aria-pressed', String(sec.getAttribute('aria-pressed')!=='true'));
    b.querySelector('#e-save').onclick = () => {
      const v = id => { const el = b.querySelector(id); return el ? el.value.trim() : undefined; };
      const list = v('#e-l'), secretNow = LISTS.find(x=>x.id===list && x.secret) ? true : sec ? sec.getAttribute('aria-pressed')==='true' : !!it._secret;
      const newAisle = list==='groceries' ? (v('#e-a') && v('#e-a')!=='__new' ? v('#e-a') : aisleOf(v('#e-t')||it.text)) : undefined;
      if(list==='groceries' && newAisle && newAisle !== aisleFor(it)){ AISLE_MAP[normText(v('#e-t')||it.text)] = newAisle; saveAisles(); }   // remember the move
      const upd = {...it, text:v('#e-t')||it.text, qty:v('#e-q'), list, aisle: newAisle,
        person:v('#e-p'), size:v('#e-s'), forWho:v('#e-w'), price:v('#e-pr'), link:v('#e-k'), note:v('#e-n'),
        due: v('#e-due') || undefined, standing: b.querySelector('#e-st').getAttribute('aria-pressed')==='true' || undefined,
        shops:[...b.querySelectorAll('[data-eshop][aria-pressed="true"]')].map(x=>x.dataset.eshop), need:(b.querySelector('[data-need][aria-pressed="true"]')||{dataset:{need:'now'}}).dataset.need};
      if(secretNow !== !!it._secret){ drop(it); upd._secret = secretNow; upd.secret = secretNow; }
      else { upd._secret = secretNow; upd.secret = secretNow || undefined; }
      if(!upd.standing){ delete upd.standing; delete upd.cycle; delete upd.cycleAisles; delete upd.cycleIdx; delete upd.prefix; }
      else if(upd.cycle && upd.text !== (upd.prefix||'') + upd.cycle[+upd.cycleIdx||0]){ delete upd.cycle; delete upd.cycleAisles; delete upd.cycleIdx; delete upd.prefix; }   // renamed by hand: stop rotating
      save(upd); closeSheet(); toast('Saved ✓');
    };
    b.querySelector('#e-del').onclick = () => { drop(it); closeSheet(); toast('Deleted'); };
  });
}

/* ---------- Clicks and start-up ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest("button,a"); if(!t) return;
  const d = t.dataset;
  if(d.list){ if(!$('#sheet').hidden) closeSheet(); return go('list', d.list); }
  if(d.go){ return go(d.go); }
  if(d.shop){ return go('shop', d.shop); }
  if(d.tick){ return toggle(d.tick); }
  if(d.star){ return toggleStar(d.star); }
  if(d.edit){ const it = all().find(i=>i.id===d.edit); return it && it.list==='wish' ? wishSheet(d.edit) : editSheet(d.edit); }
  if(d.staple){ addItem(d.staple); toast('Added ✓'); return; }
  if(d.sizes){ return go('sizes'); }
});

// Siri / Shortcuts: opening the app with ?add=milk adds "milk" to groceries
function addFromLink(){
  const q = new URLSearchParams(location.search), add = q.get('add');
  if(add){ add.split(/,|\band\b/).map(s=>s.trim()).filter(Boolean).forEach(x => addItem(x, {list:q.get('list')||'groceries'})); toast('Added from Siri ✓'); history.replaceState(null,'',location.pathname); }
}

/* =====================================================================
   WISHLIST: save a link instead of buying on impulse, wait, then decide.
   Private to each person. Arrives from the share sheet (iPhone Shortcut),
   the bookmark button, or Android's share menu (?wish=link&title=…).
   ===================================================================== */
const WISH_CATS = [['Home','🏡'],['Clothes & beauty','👗'],['Kids','🧸'],['Garden & outdoor','🌿'],['Tech','🎧'],['Books & hobbies','📚'],['Experiences','🎟️'],['Other','✨']];
let WISH = {wait:7, cats:WISH_CATS.map(c=>c[0]), icons:{}, letGo:{n:0, saved:0}, bought:0};
const wishIcon = c => WISH.icons[c] || (WISH_CATS.find(x=>x[0]===c)||['','✨'])[1];
function saveWishMeta(){ F.put('~shop_meta', {id:'wish', ...WISH}).catch(()=>{}); }
const daysSince = t => Math.floor((Date.now() - (t||Date.now())) / 864e5);
const money = n => '$' + (Math.round(n*100)/100).toLocaleString('en-AU', {minimumFractionDigits: n % 1 ? 2 : 0});

// A tidy name from the page title or, failing that, the web address
function wishTitle(url, title){
  let t = String(title||'').trim();
  if(t){ const parts = t.split(/\s+[|\-–—:]\s+/).map(x=>x.trim()).filter(Boolean); t = parts.sort((a,b)=>b.length-a.length)[0] || t;
    if(/^(home|shop|kmart|target|big w|ikea|bunnings)$/i.test(t)) t = ''; }
  if(!t && url){ try{ const u = new URL(url), segs = u.pathname.split('/').filter(Boolean);
      const seg = segs.reverse().find(x => /[a-z]{3,}/i.test(x) && !/^(p|product|products|dp|item|shop|en-au|au)$/i.test(x)) || u.hostname.replace(/^www\./,'');
      t = decodeURIComponent(seg).replace(/\.(html?|aspx|php)$/i,'').replace(/[-_+]+/g,' ').replace(/\b\d{5,}\b/g,'').replace(/\s+/g,' ').trim(); }catch(e){} }
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'New wishlist item';
}
// A best guess at the category, from the words and the shop
function guessWishCat(url, title){
  const s = (String(title)+' '+String(url)).toLowerCase(), host = (()=>{ try{ return new URL(url).hostname; }catch(e){ return ''; } })();
  const words = [['Kids',/\b(kids?|toddler|baby|babies|toy|toys|girls?|boys?|nursery|lego|puzzle|school)\b/],
    ['Clothes & beauty',/\b(dress|top|tee|shirt|jeans|pants|skirt|shoes?|sneakers?|boots?|jacket|coat|knit|bag|handbag|earrings?|necklace|skincare|serum|moisturi[sz]er|makeup|lipstick|perfume|fragrance|activewear|leggings|swim|bathers)\b/],
    ['Garden & outdoor',/\b(plants?|seeds?|garden|pots?|planter|hose|roses?|bulbs?|outdoor|bbq|lawn|trellis)\b/],
    ['Tech',/\b(phone|iphone|ipad|headphones?|airpods|charger|cable|camera|speaker|laptop|watch|kindle|tv)\b/],
    ['Books & hobbies',/\b(book|books|novel|bible|journal|paint|paints|craft|yarn|crochet|knitting|puzzle|stationery|planner|pens?)\b/],
    ['Experiences',/\b(tickets?|class|course|workshop|voucher|getaway|stay|retreat)\b/],
    ['Home',/\b(lamp|rug|vase|cushion|throw|storage|basket|chair|table|desk|shelf|shelves|bed|bedding|linen|sheets?|towels?|candle|mirror|frame|art|print|kitchen|mug|plates?|bowls?|cookware|organi[sz]er|hooks?|curtains?|blinds?)\b/]];
  const hit = words.find(([c,re]) => re.test(s)); if(hit) return hit[0];
  const shops = [['Home',/kmart|target|bigw|ikea|adairs|freedom|templeandwebster|westelm|potterybarn|myer|davidjones|zarahome|hmhome|kmart/],
    ['Clothes & beauty',/theiconic|cottonon|uniqlo|zara|hm\.com|countryroad|seedheritage|witchery|lululemon|aritzia|mecca|sephora|priceline|adorebeauty|bonds|showpo|princesspolly/],
    ['Kids',/babybunting|toyworld|kidstuff|purebaby|nature-?baby/],
    ['Garden & outdoor',/bunnings|diggers|gardenexpress|tesselaar|fothergill|eumundiroses|mitre10/],
    ['Tech',/jbhifi|apple\.com|harveynorman|thegoodguys|officeworks|dick-?smith/],
    ['Books & hobbies',/booktopia|dymocks|qbd|koorong|spotlight|lincraft|riotstores/]];
  const h = shops.find(([c,re]) => re.test(host)); return h ? h[0] : 'Other';
}
function shopFromUrl(url){ try{ const h = new URL(url).hostname.replace(/^www\./,'').split('.')[0]; return h.charAt(0).toUpperCase()+h.slice(1); }catch(e){ return ''; } }

function renderWish(l){
  const items = itemsIn('wish').filter(i=>!i.done), filter = renderWish.filter || 'all';
  const ready = i => daysSince(i.at) >= WISH.wait;
  const shown = items.filter(i => filter==='all' || (filter==='ready' && ready(i)) || i.kind===filter);
  const cats = [...WISH.cats, ...new Set(shown.map(i=>i.wcat).filter(c => c && !WISH.cats.includes(c)))];
  const row = i => { const left = WISH.wait - daysSince(i.at);
    return `<div class="wrow"><button type="button" class="it" data-edit="${i.id}"><b>${esc(i.text)}</b><span>${[i.kind==='need' ? '<span class="kind need">Need</span>' : i.kind==='want' ? '<span class="kind want">Want</span>' : '', i.price ? money(+i.price) : '', i.link ? esc(shopFromUrl(i.link)) : '', left > 0 ? `⏳ ${left} day${left===1?'':'s'} to wait` : '<b class="readyt">✅ Ready to decide</b>'].filter(Boolean).join(' · ')}</span>${i.note?`<span class="nt">${esc(i.note)}</span>`:''}</button>
      ${i.link ? `<a class="lk" href="${esc(i.link)}" target="_blank" rel="noopener" aria-label="Open link for ${esc(i.text)}">🔗</a>` : '<span></span>'}
      ${left <= 0 ? `<div class="wdecide"><span class="note">Still want it?</span><button type="button" class="pill" data-wbuy="${i.id}">🛒 Yes, buy it</button><button type="button" class="pill" data-wgo="${i.id}">👋 Let it go</button></div>` : ''}</div>`; };
  const nReady = items.filter(ready).length;
  $('#v-list').innerHTML = `<div class="bar"><button type="button" class="back" data-go="home">← Lists</button></div>
    <header class="lhead c-${l.pat}"><span class="te">${l.e}</span><div><h1>${esc(l.n)}</h1><p>${esc(l.sub)}</p></div></header>
    <p class="secret">🔒 Only you can see your wishlist. Things wait ${WISH.wait === 2 ? '2 days' : WISH.wait === 30 ? '30 days' : 'a week'} before it asks “still want it?”</p>
    <form class="quick" id="wishForm" autocomplete="off"><label class="sr" for="wa">Add to your wishlist</label><input id="wa" placeholder="Paste a link or type an idea…"><button class="btn" type="submit">Add</button></form>
    <div class="chips" style="margin:4px 0 2px">${[['all','All'],['ready',`Ready to decide${nReady?` (${nReady})`:''}`],['need','Needs'],['want','Wants']].map(([k,n]) => `<button type="button" class="pill" data-wfilter="${k}" aria-pressed="${filter===k}">${n}</button>`).join('')}</div>
    ${shown.length ? `<div class="groups">${cats.map(c => { const its = shown.filter(i => (i.wcat||'Other')===c); return its.length ? `<div class="grp-wrap"><h3 class="grp">${wishIcon(c)} ${esc(c)}</h3><div class="card">${its.sort((a,b)=>(a.at||0)-(b.at||0)).map(row).join('')}</div></div>` : ''; }).join('')}</div>`
      : `<p class="empty">${items.length ? 'Nothing here for this filter.' : 'Nothing saved yet. Next time something catches your eye, save it here instead of buying it straight away ✨'}</p>`}
    ${WISH.letGo.n ? `<p class="note" style="text-align:center;margin-top:18px">🌱 You’ve let go of ${WISH.letGo.n} thing${WISH.letGo.n===1?'':'s'}${WISH.letGo.saved ? `, ${money(WISH.letGo.saved)} not spent` : ''}.</p>` : ''}
    <div class="panel" style="margin-top:18px"><h2 class="sec" style="margin-top:0">Settings</h2>
      <p class="note" style="margin:0 0 6px">Wait before it asks “still want it?”</p><div class="chips">${[[2,'2 days'],[7,'1 week'],[30,'30 days']].map(([d,n]) => `<button type="button" class="pill" data-wwait="${d}" aria-pressed="${WISH.wait===d}">${n}</button>`).join('')}</div>
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:12px"><button type="button" class="link" id="wishInstall">📲 Save from your phone’s Share button</button><button type="button" class="link" id="wishCats">🏷️ Edit categories</button></div></div>`;
  $('#wishForm').onsubmit = e => { e.preventDefault(); const v = $('#wa').value.trim(); if(!v) return; $('#wa').value = '';
    const url = (v.match(/https?:\/\/\S+/)||[])[0]; wishSheet(null, url ? {link:url, title:v.replace(url,'').trim()} : {title:v}); };
  $('#v-list').querySelectorAll('[data-wfilter]').forEach(b => b.onclick = () => { renderWish.filter = b.dataset.wfilter; renderWish(l); });
  $('#v-list').querySelectorAll('[data-wwait]').forEach(b => b.onclick = () => { WISH.wait = +b.dataset.wwait; saveWishMeta(); renderWish(l); toast('Saved ✓'); });
  $('#v-list').querySelectorAll('[data-wbuy]').forEach(b => b.onclick = () => wishBuy(b.dataset.wbuy));
  $('#v-list').querySelectorAll('[data-wgo]').forEach(b => b.onclick = () => wishLetGo(b.dataset.wgo));
  $('#wishInstall').onclick = wishInstallSheet; $('#wishCats').onclick = wishCatsSheet;
}
function wishSheet(id, pre={}){
  const it = id ? all().find(i=>i.id===id) : {text: wishTitle(pre.link, pre.title), link: pre.link||'', wcat: guessWishCat(pre.link||'', pre.title||''), kind:'', price:'', note: pre.note||''};
  if(!it) return; let cat = it.wcat || 'Other', kind = it.kind || '';
  const cats = [...new Set([...WISH.cats, cat])];
  openSheet(id ? 'Wishlist item' : '✨ Save to your wishlist', `
    <label class="l" for="w-t">What is it?</label><input class="f" id="w-t" value="${esc(it.text)}">
    <p class="l">Is it a need or a want?</p>
    <div class="g2"><button type="button" class="nwbtn" data-nw="need" aria-pressed="${kind==='need'}"><b>Need</b><span>It solves a real problem</span></button><button type="button" class="nwbtn" data-nw="want" aria-pressed="${kind==='want'}"><b>Want</b><span>It would be lovely</span></button></div>
    <p class="l">Category ${!id ? '<span class="note" style="text-transform:none;letter-spacing:0">(my best guess, change it if needed)</span>' : ''}</p>
    <div class="chips">${cats.map(c => `<button type="button" class="pill" data-wc="${esc(c)}" aria-pressed="${c===cat}">${wishIcon(c)} ${esc(c)}</button>`).join('')}<button type="button" class="pill" data-wc="__new">＋ New</button></div>
    <div class="g2"><div><label class="l" for="w-p">Price (optional)</label><input class="f" id="w-p" inputmode="decimal" value="${esc(it.price||'')}" placeholder="$"></div><div><label class="l" for="w-k">Link</label><input class="f" id="w-k" type="url" value="${esc(it.link||'')}" placeholder="https://…"></div></div>
    <label class="l" for="w-n">Why I want it (optional)</label><input class="f" id="w-n" value="${esc(it.note||'')}" placeholder="e.g. for the reading nook">
    ${id ? `<p class="note">Saved ${daysSince(it.at)===0 ? 'today' : daysSince(it.at)===1 ? 'yesterday' : daysSince(it.at)+' days ago'}.</p>` : ''}
    <div class="g2" style="margin-top:14px"><button class="btn" id="w-save" type="button">${id ? 'Save' : 'Save to wishlist'}</button>${id ? '<button class="btn line" id="w-del" type="button">Delete</button>' : ''}</div>
    ${id ? `<div class="g2" style="margin-top:8px"><button class="btn line" id="w-buy" type="button">🛒 Buy it now</button><button class="btn line" id="w-go" type="button">👋 Let it go</button></div>` : ''}`, b => {
    b.querySelectorAll('[data-nw]').forEach(x => x.onclick = () => { kind = x.dataset.nw; b.querySelectorAll('[data-nw]').forEach(y => y.setAttribute('aria-pressed', String(y===x))); });
    b.querySelectorAll('[data-wc]').forEach(x => x.onclick = () => {
      if(x.dataset.wc==='__new'){ const n = (prompt('Name the new category')||'').trim(); if(!n) return; if(!WISH.cats.includes(n)){ WISH.cats.splice(Math.max(0, WISH.cats.indexOf('Other')), 0, n); WISH.icons[n] = '🏷️'; saveWishMeta(); }
        cat = n; const nb = document.createElement('button'); nb.type='button'; nb.className='pill'; nb.dataset.wc=n; nb.textContent = '🏷️ '+n; x.before(nb); nb.onclick = () => { cat = n; b.querySelectorAll('[data-wc]').forEach(y => y.setAttribute('aria-pressed', String(y===nb))); }; nb.click(); return; }
      cat = x.dataset.wc; b.querySelectorAll('[data-wc]').forEach(y => y.setAttribute('aria-pressed', String(y===x))); });
    b.querySelector('#w-save').onclick = () => {
      if(!kind){ toast('Choose need or want first 🙂'); return; }
      const v = k => b.querySelector(k).value.trim(), price = v('#w-p').replace(/[^\d.]/g,'');
      const data = {text: v('#w-t') || it.text, link: v('#w-k'), wcat: cat, kind, price: price || undefined, note: v('#w-n') || undefined};
      if(id){ const upd = {...it, ...data}; const i = mine.findIndex(x=>x.id===id); if(i>=0) mine[i] = {...mine[i], ...data}; save({...upd, _secret:true}); toast('Saved ✓'); }
      else { const ni = {id:F.uid('w'), list:'wish', done:false, need:'sometime', at:Date.now(), by:(user && user.displayName || '').split(' ')[0], secret:true, ...data};
        mine.push(ni); save({...ni, _secret:true}); toast(kind==='want' ? 'Saved. Let’s see if you still want it in a few days ✨' : 'Saved to your wishlist ✓'); }
      closeSheet(); if(view==='list' && openList==='wish') render(); else go('list','wish');
    };
    const del = b.querySelector('#w-del'); if(del) del.onclick = () => { if(!confirm('Delete this from your wishlist?')) return; drop({...it, _secret:true}); mine = mine.filter(x=>x.id!==id); closeSheet(); render(); };
    const bb = b.querySelector('#w-buy'); if(bb) bb.onclick = () => { closeSheet(); wishBuy(id); };
    const gg = b.querySelector('#w-go'); if(gg) gg.onclick = () => { closeSheet(); wishLetGo(id); };
  });
}
// "Yes, buy it": move it onto a shopping list
const WISH_TO_LIST = {'Home':'home', 'Clothes & beauty':'clothes', 'Kids':'kids', 'Garden & outdoor':'bunnings'};
function wishBuy(id){
  const it = all().find(i=>i.id===id); if(!it) return;
  const suggest = WISH_TO_LIST[it.wcat] || 'home', lists = LISTS.filter(l => l.id!=='wish');
  openSheet('🛒 Add it to which list?', `<p class="note" style="margin-top:0">“${esc(it.text)}” moves off your wishlist and onto a shopping list${it.link ? ', with its link' : ''}.</p>
    <div class="chips">${lists.map(l => `<button type="button" class="pill" data-wto="${l.id}" aria-pressed="${l.id===suggest}">${l.e} ${esc(l.n)}</button>`).join('')}</div>`, b =>
    b.querySelectorAll('[data-wto]').forEach(x => x.onclick = () => {
      const to = LISTS.find(l=>l.id===x.dataset.wto), me = PEOPLE.find(p => p.n === (user && user.displayName || '').split(' ')[0]);
      const ni = {id:F.uid('s'), text:it.text, qty:'', list:to.id, done:false, need:'now', at:Date.now(), by:it.by, link:it.link||undefined, note:it.note||undefined, price:it.price||undefined};
      if(to.id==='clothes' && me) ni.person = me.id;
      if(to.id==='groceries') ni.aisle = aisleOf(it.text);
      if(to.secret){ ni.secret = true; mine.push(ni); save({...ni, _secret:true}); } else { shared.push(ni); save(ni); }
      drop({...it, _secret:true}); mine = mine.filter(m=>m.id!==id); WISH.bought = (WISH.bought||0) + 1; saveWishMeta();
      closeSheet(); render(); toast(`Added to ${to.n} 🛒`);
    }));
}
// "Let it go": remove it, and count what wasn't spent
function wishLetGo(id){
  const it = all().find(i=>i.id===id); if(!it) return;
  drop({...it, _secret:true}); mine = mine.filter(m=>m.id!==id);
  WISH.letGo = {n:(WISH.letGo.n||0) + 1, saved:(WISH.letGo.saved||0) + (+it.price || 0)}; saveWishMeta(); render();
  toast('Let go 🌱 Well done for waiting.');
}
function wishCatsSheet(){
  openSheet('🏷️ Wishlist categories', `<p class="note" style="margin-top:0">Rename or remove categories, or add your own.</p>
    <div class="card">${WISH.cats.map((c,i) => `<div class="row-i" style="grid-template-columns:1fr auto auto"><span>${wishIcon(c)} ${esc(c)}</span><button type="button" class="pill" data-cren="${i}">Rename</button>${c==='Other' ? '<span></span>' : `<button type="button" class="pill" data-cdel="${i}">Remove</button>`}</div>`).join('')}</div>
    <form class="quick" id="catAdd" style="margin-top:12px" autocomplete="off"><input id="catNew" placeholder="New category, e.g. Holidays" aria-label="New category"><button class="btn" type="submit">Add</button></form>`, b => {
    b.querySelectorAll('[data-cren]').forEach(x => x.onclick = () => { const i = +x.dataset.cren, old = WISH.cats[i], n = (prompt('Rename category', old)||'').trim(); if(!n || n===old) return;
      WISH.cats[i] = n; WISH.icons[n] = wishIcon(old); itemsIn('wish').filter(it=>it.wcat===old).forEach(it => { const m = mine.find(x=>x.id===it.id); if(m){ m.wcat = n; save({...m, _secret:true}); } }); saveWishMeta(); wishCatsSheet(); render(); });
    b.querySelectorAll('[data-cdel]').forEach(x => x.onclick = () => { const i = +x.dataset.cdel, c = WISH.cats[i]; if(!confirm(`Remove “${c}”? Anything in it moves to Other.`)) return;
      WISH.cats.splice(i,1); itemsIn('wish').filter(it=>it.wcat===c).forEach(it => { const m = mine.find(x=>x.id===it.id); if(m){ m.wcat = 'Other'; save({...m, _secret:true}); } }); saveWishMeta(); wishCatsSheet(); render(); });
    b.querySelector('#catAdd').onsubmit = e => { e.preventDefault(); const n = b.querySelector('#catNew').value.trim(); if(!n || WISH.cats.includes(n)) return; WISH.cats.splice(Math.max(0, WISH.cats.indexOf('Other')), 0, n); WISH.icons[n] = '🏷️'; saveWishMeta(); wishCatsSheet(); render(); };
  });
}
// The bookmark button and the iPhone share-sheet Shortcut
const appUrl = () => location.origin + location.pathname;
const wishBookmarklet = () => `javascript:(function(){var u='${appUrl().replace(/'/g,"\\'")}?wish='+encodeURIComponent(location.href)+'&title='+encodeURIComponent(document.title);var w=window.open(u,'_blank');if(!w)location.href=u;})();`;
function copyText(t, okMsg){ (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(okMsg)).catch(() => { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); toast(okMsg); }catch(e){ toast('Couldn’t copy. Press and hold to copy instead.'); } ta.remove(); }); }
function wishInstallSheet(){
  const shortcutText = appUrl() + '?wish=';
  openSheet('📲 Save from anywhere', `
    <h3 class="grp" style="margin-top:0">On your iPhone: the Share button</h3>
    <p class="note" style="margin-top:0">iPhone home screen apps can’t appear in the Share menu by themselves, so a free Apple Shortcut does it. About 3 minutes, once.</p>
    <ol class="steps">
      <li>Open the <b>Shortcuts</b> app and tap <b>＋</b>.</li>
      <li>Tap the name at the top and rename it <b>Add to Wishlist</b>.</li>
      <li>Tap <b>ⓘ</b> (or the name’s menu), then turn on <b>Show in Share Sheet</b>. Tap <b>Any</b> at the top and choose only <b>URLs</b> and <b>Safari web pages</b>.</li>
      <li>Add the action <b>URL Encode</b>. It uses the <b>Shortcut Input</b> automatically.</li>
      <li>Add the action <b>Text</b>, paste the address below, then tap at the end and choose <b>URL Encoded Text</b>.<br><code class="cpy">${esc(shortcutText)}</code><button type="button" class="pill" id="cpyShort" style="margin-top:6px">Copy the address</button></li>
      <li>Add the action <b>Open URLs</b>, then tap <b>Done</b>.</li>
    </ol>
    <p class="note">Then in Safari, the Kmart app or anywhere: <b>Share → Add to Wishlist</b>. (If it’s not in the list, scroll to <b>Edit Actions</b> and add it to your favourites.) It opens in Safari, so sign in there once.</p>
    <h3 class="grp">On your computer: a bookmark button</h3>
    <p class="note" style="margin-top:0">Drag this button to your bookmarks bar. On any shop page, click it to save the page to your wishlist.</p>
    <a class="btn" href="${esc(wishBookmarklet())}" id="bmBtn" style="text-decoration:none;display:inline-block">✨ Wishlist</a>
    <h3 class="grp">On your iPhone in Safari: a bookmark (optional)</h3>
    <ol class="steps"><li>Tap <b>Copy the bookmark code</b> below.</li><li>In Safari, bookmark any page (Share → Add Bookmark), naming it <b>✨ Wishlist</b>.</li><li>Open your bookmarks, tap <b>Edit</b>, choose the new bookmark, and replace its address with the copied code.</li><li>On a product page, tap the address bar and choose <b>✨ Wishlist</b>.</li></ol>
    <button type="button" class="pill" id="cpyBm">Copy the bookmark code</button>`, b => {
    b.querySelector('#cpyShort').onclick = () => copyText(shortcutText, 'Address copied ✓');
    b.querySelector('#cpyBm').onclick = () => copyText(wishBookmarklet(), 'Bookmark code copied ✓');
    b.querySelector('#bmBtn').onclick = e => { e.preventDefault(); toast('Drag this button to your bookmarks bar rather than clicking it.'); };
  });
}
// Arriving from the share sheet, the bookmark, or Android's share menu
(function stashIncomingWish(){
  const q = new URLSearchParams(location.search), text = q.get('text') || '';
  const link = q.get('wish') || q.get('url') || (text.match(/https?:\/\/\S+/)||[])[0];
  if(!link && !q.has('wish')) return;
  try{ localStorage.setItem('ol-pending-wish', JSON.stringify({link: link||'', title: q.get('title') || text.replace(link||'','').trim(), at: Date.now()})); }catch(e){}
  history.replaceState(null, '', location.pathname + '#list-wish');
})();
function takePendingWish(){
  let p = null; try{ p = JSON.parse(localStorage.getItem('ol-pending-wish')||'null'); localStorage.removeItem('ol-pending-wish'); }catch(e){}
  if(!p || Date.now() - p.at > 15*60000) return;
  go('list','wish'); setTimeout(() => wishSheet(null, {link:p.link, title:p.title}), 150);
}

/* Items Thea listed in the Household chat (Nov 2026), added once on first open. */
const PRELOAD = [
  ['T-shirts','clothes',{person:'thea'}],['Body suits','clothes',{person:'thea'}],['Gym towel','clothes',{person:'thea'}],['Training shoes','clothes',{person:'thea'}],['Under skirt','clothes',{person:'thea'}],
  ['Bathers','clothes',{person:'thomas'}],['Bathers','clothes',{person:'belle'}],['Rain jacket','clothes',{shops:['Kmart']}],
  ['Hue light bulb','bunnings',{shops:['Bunnings']}],
  ['Tea towels (for presents)','home',{shops:['Kmart']}],['Party supplies box','home',{shops:['Kmart']}],['Craft box','home',{shops:['Kmart']}],
  ['Studymate book cover roll, 1 m × 450 mm, white','kids',{shops:['Kmart'], link:'https://www.kmart.com.au/product/studymate-book-cover-roll-1mx450mm-white-110039867/'}],
  ['Hooks for Thomas’s wall and Belle','home',{shops:['Kmart']}],['Silicone muffin trays','home',{shops:['Kmart']}],['Bread zip-lock bags','home',{shops:['Kmart']}],
  ['Gas mask','home',{}],['Dishwasher cap replacements','home',{}],['Blue light glasses','home',{}],
  ['Spot cleaner refill','groceries',{aisle:'Cleaning & household'}],['Cleaning cloths','groceries',{aisle:'Cleaning & household'}]
];
/* The Honey Do List (shared): jobs Thea would like Nathan to do around the house. Added once. */
const HONEYDO = [
  ['Download the audio of The New Adventures of Winnie the Pooh for the Yoto', {note:'The actual audio version'}],
  ['Toilet roll holder', {}],
  ['Thea’s drawers', {}],
  ['Anchor furniture to the wall', {note:'– Kids’ kitchen?\n– Cabinet with the amp in it?\n– Thea’s new chest of drawers\n– Tall drawers in Thea’s wardrobe', due:'2026-09-18'}],
  ['Fix the foam insulation at the front door', {}]
];
// Checks every time the app opens: if the Honey Do List (or its first jobs) are missing, they're added.
// If Thea deletes the list on purpose, that's remembered and it isn't added back.
async function addHoneyDoOnce(){
  try{
    const mark = await F.getOne('shop_meta', 'preload-honeydo');
    if(mark && mark.deleted) return;
    const cur = await F.getOne('shop_meta', 'lists'), custom = (cur && cur.custom) || [];
    const listMissing = !custom.some(l => l.id==='honeydo');
    if(listMissing){ custom.push({id:'honeydo', n:'Honey Do List', e:'🍯', sub:'Jobs for Nathan around the house', pat:'butter'}); await F.put('shop_meta', {id:'lists', custom}); }
    if(listMissing || !mark){
      const have = new Set(shared.map(i => i.id));
      for(const [i, [text, extra]] of HONEYDO.entries()) if(!have.has('honey-'+i)) await F.put('shop_items', {id:'honey-'+i, text, qty:'', list:'honeydo', done:false, need:'now', at:Date.now(), by:'Thea', ...extra});
      await F.put('shop_meta', {id:'preload-honeydo', at:Date.now()});   // marked only once everything is saved
    }
  }catch(e){ console.warn('[Our List] Honey Do List', e); }
}
async function preloadOnce(){
  try{ const done = await F.getOne('shop_meta', 'preload-nov-2026'); if(done) return;
    const have = new Set(shared.map(i => i.id));
    for(const [i, [text, list, extra]] of PRELOAD.entries()) if(!have.has('pre-'+i)) await F.put('shop_items', {id:'pre-'+i, text, qty:'', list, done:false, need:'now', at:Date.now(), by:'Thea', ...extra});
    await F.put('shop_meta', {id:'preload-nov-2026', at:Date.now()});
  }catch(e){ /* try again next time */ }
}
function start(){
  $('#signin').onclick = () => F.signIn().catch(() => $('#gatemsg').textContent = 'Sign-in didn’t work. Please try again.');
  F.watchUser(u => {
    user = u;
    if(!u){ $('#gate').hidden = false; ['home','list','shop','sizes'].forEach(v => $('#v-'+v).hidden = true); return; }
    $('#gate').hidden = true; F.setOwner && F.setOwner(u.email);
    let firstLoad = true;
    F.listen('shop_items', rows => { shared = rows; render(); standingCheck(); if(firstLoad){ firstLoad = false; addFromLink(); takePendingWish(); preloadOnce().then(addHoneyDoOnce).then(standingOnce).then(giftsFromLink); } }, () => toast('Couldn’t load the lists. Check you’re signed in.'));
    F.listen('~shop_items', rows => { mine = rows; render(); standingCheck(); }, () => {});
    F.listen('~shop_meta', rows => { const l = rows.find(r => r.id==='lists'); CUSTOM_MINE = l ? (l.custom||[]) : [];
      const w = rows.find(r => r.id==='wish'); if(w) WISH = {...WISH, ...w, letGo:{n:0, saved:0, ...(w.letGo||{})}, icons:{...(w.icons||{})}, cats:(w.cats && w.cats.length ? w.cats : WISH.cats)};
      rebuildLists(); render(); }, () => {});
    F.listen('shop_meta', rows => { const lists = rows.find(r => r.id==='lists'); CUSTOM_SHARED = lists ? (lists.custom||[]) : []; rebuildLists(); render(); const a = rows.find(r => r.id==='aisles'); if(a){ AISLE_ORDER = (a.order && a.order.length) ? a.order : DEFAULT_ORDER.slice(); AISLE_MAP = a.map || {}; AISLE_ICONS = a.icons || {}; render(); } }, () => {});
    F.listen('shop_sizes', rows => { sizes = Object.fromEntries(rows.map(r => [r.id, r])); if(view==='sizes') render(); }, () => {});
    const h = location.hash.slice(1); if(h.startsWith('list-')) go('list', h.slice(5)); else if(h.startsWith('shop-')) go('shop', decodeURIComponent(h.slice(5))); else go(h==='sizes'?'sizes':'home');
  });
}
start();
