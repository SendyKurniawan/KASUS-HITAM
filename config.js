/* ============================================================
   CONFIG — Firebase credentials, constants, static data
   ============================================================ */

const firebaseConfig = {
  apiKey: "AIzaSyCjPYOlUN4SxwqUfhMq1aiJOiOMrlinSlg",
  authDomain: "kasus-hitam.firebaseapp.com",
  databaseURL: "https://kasus-hitam-default-rtdb.firebaseio.com",
  projectId: "kasus-hitam",
  storageBucket: "kasus-hitam.firebasestorage.app",
  messagingSenderId: "810595777839",
  appId: "1:810595777839:web:875a558bd3c9139112b5da",
  measurementId: "G-MZJSGFHVTP"
};

const CARD_IMAGES = window.CARD_IMAGES || {};

const PLAYER_AVATARS = [
  "misc/avatar/avatar1.png",
  "misc/avatar/avatar2.png",
  "misc/avatar/avatar3.png",
  "misc/avatar/avatar4.jpeg",
  "misc/avatar/avatar5.jpeg",
  "misc/avatar/avatar6.png",
];

const MAX_ROUNDS = 10;
const MAX_TILES = 6;
const CHOICE_THRESHOLD = 3;
const CHOICE_COUNT = 3;
const VOTE_AUTO_THRESHOLD = 0.6;
const VOTE_WHEEL_THRESHOLD = 0.5;
const VOTE_AUTO_ACCEPT_SECONDS = 20;
const CHATTER_LIMIT = 12;
const CHATTER_STORE_LIMIT = 40;
const START_TRANSITION_SECONDS = 5;
const BLACK_FADE_MS = 450;
/* ---------- Reconnection grace ---------- */
const DISCONNECT_GRACE_SECONDS = 30;   /* how long to hold a slot after disconnect */
const CLEANUP_INTERVAL_MS      = 5000; /* how often to sweep stale players */
/* 🧪 DEBUG — when true, bot murderers never lock in a solution.
   Set to false for normal gameplay. */
const DEBUG_BOT_MURDERER_HOLDS_SOLUTION = false;

/* 🧪 DEBUG — when true, YOU always become the Accomplice when a new
   game is built. Set to false for normal gameplay. */
const DEBUG_FORCE_ACCOMPLICE = false;

const CLUES = [
"Bloodstained Glove","Broken Watch","Chess Piece","Cigarette Butt","Porcelain Doll",
"Leather Diary","Gold Earring","Fountain Pen","Hair Dryer","Ice Pick",
"Lipstick","Marble","Mirror Fragment","Necklace","Old Photograph",
"Playing Card","Pocket Knife","Red Scarf","Rope Frag Scarf","Silver Spoon",
"Teddy Bear","Theatre Ticket","Torn Letter","Umbrella","Wedding Ring",
"Whiskey Bottle","Adjustable Wrench","Balloon","Bird Feather","Bookmark",
"Brass Key","Chewing Gum","Coffee Mug","Comb","Crystal Goblet",
"Dog Collar","Envelope","Fishing Hook","Flashlight","Garden Shears",
"Guitar String","Handcuffs","Harmonica","Headphones","High Heel Shoe",
"Ink Bottle","Jar of Jam","Kite String","Magnifying Glass","Mouse Trap",
"Nail File","Oil Can","Paint Brush","Perfume Bottle","Pill Bottle",
"Pocket Mirror","Postage Stamp","Rubber Band","Safety Pin","Sewing Needle",
"Shoe Lace","Snow Globe","Stethoscope","Stopwatch","Suitcase",
"Sunglasses","Thimble","Toothbrush","Trophy","Violin Bow",
"Wallet","Whistle","Wine Cork"
];

const MEANS = [
"Poison","Pistol","Rope","Kitchen Knife","Pillow","Baseball Bat",
"Hammer","Axe","Sword","Candlestick","Heavy Wrench","Dumbbell",
"Chainsaw","Power Drill","Scalpel","Syringe","Crowbar","Dagger",
"Sledgehammer","Screwdriver","Wire","Plastic Bag","Bare Hands",
"Venomous Snake","Boiling Water","Acid","Sleeping Pills",
"Anesthetic","Bow And Arrow","Crossbow","Spear","Machete","Cleaver",
"Golf Club","Hockey Stick","Pool Cue","Frying Pan","Shovel","Pitchfork",
"Nail Gun","Lawnmower",
/* ---------- NEW ADDITIONS ---------- */
"Rusty Knife","Butter Knife","Scissor Branch","Cutter","Razor","Cresent Blade",
"Scissors","Glass Shard","Razor Hair Cut","Broken Bottle Glass","Fork","Spear Gun",
"Wood Carving Tools","Nail","Needle","Rifle","Shotgun","Fire Cracker",
"Gas Cylinder","Gas Helium","Gun Powder","Granade","Poisonous Spider","Scorpio",
"Tarantula","Rat Poison","Cyanide","Poisonous Food","Electric Cable","Wrench",
"Wooden Block","Flower Pot","Iron Pipe","Wooden Cutting Board","Empty Glass Bottle","Stone",
"Belt","Tie","Hose","Dog Chain"
];

const TILES = [
  { id:'cause', name:'Cause of Death', fixed:true,
    options:['Stabbing','Gunshot','Strangulation','Blunt Force','Poisoning','Drowning','Burning','Fall from Height'] },
  { id:'location', name:'Location of Crime', fixed:true,
    options:['Restaurant','Hotel','Office','Park','School','Hospital','Casino','Ship'] },
  { id:'corpse', name:'Condition of the Corpse',
    options:['Still Warm','Cold','Rigor Mortis','Dismembered','Burned','Frozen'] },
  { id:'time', name:'Time of Death',
    options:['Dawn','Morning','Noon','Afternoon','Evening','Midnight'] },
  { id:'weather', name:'Weather',
    options:['Clear','Rainy','Snowy','Foggy','Windy','Stormy'] },
  { id:'occupation', name:"Victim's Occupation",
    options:['Teacher','Doctor','Chef','Police Officer','Farmer','Student'] },
  { id:'age', name:"Victim's Age",
    options:['Under 10','Teens','20s','30s','40s','50s or Older'] },
  { id:'build', name:"Victim's Build",
    options:['Frail','Slim','Average','Athletic','Heavy','Muscular'] },
  { id:'expression', name:"Victim's Expression",
    options:['Calm','Terrified','Angry','Surprised','Smiling','In Pain'] },
  { id:'relation', name:'Relationship to Suspect',
    options:['Stranger','Acquaintance','Friend','Family','Colleague','Lover'] },
  { id:'blood', name:'Blood Splatter',
    options:['None','A Few Drops','Smear','Spray Pattern','Pool of Blood','Trails'] },
  { id:'evidence', name:'Evidence Left Behind',
    options:['Fingerprints','Footprints','Bloody Handprint','Torn Fabric','Hair Strands','None'] },
  { id:'sounds', name:'Sounds Heard',
    options:['Scream','Gunshot','Glass Breaking','Argument','Music','Silence'] },
  { id:'clothing', name:"Victim's Clothing",
    options:['Formal Suit','Casual Wear','Uniform','Nightwear','Sportswear','Costume'] },
  { id:'position', name:"Corpse's Position",
    options:['Face Up','Face Down','Seated','Hanging','Crouched','Hidden'] },
  { id:'scene', name:'Scene of the Crime',
    options:['Pristine','Slightly Messy','Ransacked','Signs of Struggle','Blood Everywhere','Staged'] },
  { id:'witnesses', name:'Witnesses',
    options:['None','One Person','Several People','A Child','An Animal','Security Camera'] },
  { id:'behavior', name:"Suspect's Behavior",
    options:['Calm','Nervous','Aggressive','Crying','Overly Helpful','Avoiding Eye Contact'] },
  { id:'weaponfound', name:'Murder Weapon Found?',
    options:['Not Found','Hidden Nearby',"In Victim's Hand",'In the Trash','Washed Clean','On the Suspect'] },
  { id:'habits', name:"Victim's Habits",
    options:['Smoker','Drinker','Gambler','Fitness Freak','Bookworm','Workaholic'] }
];

const MEANS_TO_CAUSE = {
  /* ---- original 41 ---- */
  "Poison":"Poisoning","Pistol":"Gunshot","Rope":"Strangulation","Kitchen Knife":"Stabbing",
  "Pillow":"Strangulation","Baseball Bat":"Blunt Force","Hammer":"Blunt Force","Axe":"Blunt Force",
  "Sword":"Stabbing","Candlestick":"Blunt Force","Heavy Wrench":"Blunt Force","Dumbbell":"Blunt Force",
  "Chainsaw":"Stabbing","Power Drill":"Stabbing","Scalpel":"Stabbing","Syringe":"Poisoning",
  "Crowbar":"Blunt Force","Dagger":"Stabbing","Sledgehammer":"Blunt Force","Screwdriver":"Stabbing",
  "Wire":"Strangulation","Plastic Bag":"Strangulation","Bare Hands":"Strangulation",
  "Venomous Snake":"Poisoning","Boiling Water":"Burning","Acid":"Burning","Sleeping Pills":"Poisoning",
  "Anesthetic":"Poisoning","Bow And Arrow":"Stabbing","Crossbow":"Stabbing",
  "Spear":"Stabbing","Machete":"Stabbing","Cleaver":"Stabbing","Golf Club":"Blunt Force",
  "Hockey Stick":"Blunt Force","Pool Cue":"Blunt Force","Frying Pan":"Blunt Force","Shovel":"Blunt Force",
  "Pitchfork":"Stabbing","Nail Gun":"Stabbing","Lawnmower":"Blunt Force",

  /* ---- new additions ---- */
  "Rusty Knife":"Stabbing",       "Butter Knife":"Stabbing",
  "Scissor Branch":"Stabbing",    "Cutter":"Stabbing",
  "Razor":"Stabbing",             "Cresent Blade":"Stabbing",
  "Scissors":"Stabbing",          "Glass Shard":"Stabbing",
  "Razor Hair Cut":"Stabbing",    "Broken Bottle Glass":"Stabbing",
  "Fork":"Stabbing",              "Spear Gun":"Stabbing",
  "Wood Carving Tools":"Stabbing","Nail":"Stabbing",
  "Needle":"Stabbing",            "Rifle":"Gunshot",
  "Shotgun":"Gunshot",            "Fire Cracker":"Burning",
  "Gas Cylinder":"Poisoning",     "Gas Helium":"Poisoning",
  "Gun Powder":"Burning",         "Granade":"Burning",
  "Poisonous Spider":"Poisoning", "Scorpio":"Poisoning",
  "Tarantula":"Poisoning",        "Rat Poison":"Poisoning",
  "Cyanide":"Poisoning",          "Poisonous Food":"Poisoning",
  "Electric Cable":"Burning",     "Wrench":"Blunt Force",
  "Wooden Block":"Blunt Force",   "Flower Pot":"Blunt Force",
  "Iron Pipe":"Blunt Force",      "Wooden Cutting Board":"Blunt Force",
  "Empty Glass Bottle":"Blunt Force","Stone":"Blunt Force",
  "Belt":"Strangulation",         "Tie":"Strangulation",
  "Hose":"Strangulation",         "Dog Chain":"Strangulation"
};

const BOT_NAMES = ['Alfred','Beatrice','Claude','Diana','Edgar','Florence','Gustav','Helena',
  'Igor','Julia','Klaus','Lena','Marcus','Nadia','Oscar','Petra','Quinn','Rosa','Sigmund','Tessa'];

const USEFUL_TILES = ['cause','sounds','blood','weaponfound','corpse','position','scene','behavior'];