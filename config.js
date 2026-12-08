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

/* ============================================================
   FINAL ROUND — fixed 60-second badge window on round 10.
   ============================================================ */
const FINAL_ROUND_BADGE_WINDOW = 60;

/* ============================================================
   ROUND TIMER — scales with player count
   4-6 players  → 30-60s
   7-10 players → 90-120s
   11+ players  → capped at 120s
   ============================================================ */
function computeRoundDuration(playerCount){
  return 300;
}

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

/* ============================================================
   LOCATION SETS — 5 themed groups of 7 options each.
   One set is randomly picked per game and shown as the
   Location of Crime tile.
   ============================================================ */
const LOCATION_SETS = [
  /* Set 1 — Lodging / transit */
  ['Dormitory','Elevator','Hotel','House','Ship','Vacation Home','Unknown'],

  /* Set 2 — Commercial */
  ['Bank','Bookstore','Business','Office','Store','Supermarket','Unknown'],

  /* Set 3 — Institutions */
  ['Classroom','Construction Site','Hospital','Public Building','Restaurant','School','Unknown'],

  /* Set 4 — Nightlife / open */
  ['Alleyway','Bar','Cafetaria','Casino','Playground','Pub','Unknown'],

  /* Set 5 — Outdoors */
  ['Campsite','Common Outdoor Space','Forest','Park','Secluded Outdoor Space','Woods','Unknown']
];

/* ============================================================
   SCENE OF CRIME TILES — 3 fixed starting tiles + 37 draw tiles
   ============================================================ */
const TILES = [
  /* ---------- fixed starting tiles (2) ---------- */
  { id:'location', name:'Location of Crime', fixed:true,
    options: LOCATION_SETS[0] },

  { id:'cause', name:'Cause of Death', fixed:true,
    options:['Stabbing','Gunshot','Strangulation','Blunt Force','Poisoning','Cut'] },

  /* ---------- drawn tiles ---------- */
  { id:'blood', name:'Blood Splatter',
    options:['A Few Drops','Pool of Blood','Smear','Spray Pattern','Trails','None'] },
  { id:'corpse', name:'Condition of the Corpse',
    options:['Burned','Cold','Dismembered','Frozen','Rigor Mortis','Still Warm'] },
  { id:'corpsecondition', name:'Corpse Condition',
    options:['Decayed','Incomplete','Intact','Stiff','Still Warm','Twisted'] },
  { id:'position', name:"Corpse's Position",
    options:['Crouched','Face Down','Face Up','Hanging','Hidden','Seated'] },
  { id:'day', name:'Day of Crime',
    options:['Autumn','Spring','Summer','Weekend','Weekday','Winter'] },
  { id:'duration', name:'Duration of Crime',
    options:['Brief','Few Days','Gradual','Instantaneous','Prolonged','Unclear'] },
  { id:'evidence', name:'Evidence Left Behind',
    options:['Artistic','Natural','Personal','Synthetic','Unrelated','Written'] },
  { id:'evidence2', name:'Evidence Left Behind 2',
    options:['Bloody Handprint','Fingerprints','Footprints','Hair Strands','Torn Fabric','None'] },
  { id:'impression', name:'General Impression',
    options:['Common','Creative','Cruel','Horrible','Silly','Suspicious'] },
  { id:'hint', name:'Hint on Corpse',
    options:['All-over','Chest','Head','Limbs','Partial','None'] },
  { id:'inprogress', name:'In Progress',
    options:['Assembly','Dining','Entertainment','Relaxation','Trading','Visit'] },
  { id:'motive', name:'Motive',
    options:['Hatred','Jealousy','Justice','Love','Money','Power'] },
  { id:'weapon', name:'Murder Weapon',
    options:['Already at the Scene','Belonged to Killer','Difficult to Acquire','Easily Accessed','Missing','Unexpected'] },
  { id:'weaponfound', name:'Murder Weapon Found',
    options:['Hidden Nearby','In the Trash',"In Victim's Hand",'Not Found','On the Suspect','Washed Clean'] },
  { id:'murdererpersonality', name:"Murderer's Personality",
    options:['Arrogant','Fearful','Forceful','Greedy','Perverted','Serious'] },
  { id:'bystander', name:'Noticed by Bystander',
    options:['Action','Nothing','Prolonged Sound','Smell','Sudden Sound','Visual'] },
  { id:'relation', name:'Relationship to Suspect',
    options:['Acquaintance','Colleague','Family','Friend','Lover','Stranger'] },
  { id:'scene', name:'Scene of the Crime',
    options:['Blood Everywhere','Pristine','Ransacked','Signs of Struggle','Slightly Messy','Staged'] },
  { id:'smell', name:'Smell in the Air',
    options:['Chemical','Flowers','Food','Garbage','Human Waste','Perfume'] },
  { id:'social', name:'Social Relationship',
    options:['Colleagues','Employee','Friends','Lovers','Relatives','Strangers'] },
  { id:'sounds', name:'Sounds Heard',
    options:['Argument','Glass Breaking','Gunshot','Music','Scream','Silence'] },
  { id:'scenestate', name:'State of the Scene',
    options:['Ashes','Bits and Pieces','Cracked','Disorderly','Tidy','Water Stain'] },
  { id:'incident', name:'Sudden Incident',
    options:['Conflict','Fire','Loss of Valuables','Nothing','Power Failure','Scream'] },
  { id:'behavior', name:"Suspect's Behavior",
    options:['Aggressive','Avoiding Eye Contact','Calm','Crying','Nervous','Overly Helpful'] },
  { id:'time', name:'Time of Death',
    options:['Dawn','Morning','Noon','Afternoon','Evening','Midnight'] },
  { id:'trace', name:'Trace at the Scene',
    options:['Blood Stain','Bodily Fluid','Bruise','Fingerprint','Footprint','Scar'] },
  { id:'age', name:"Victim's Age",
    options:['Under 10','Teens','20s','30s','40s','50s or Older'] },
  { id:'build', name:"Victim's Build 1",
    options:['Athletic','Average','Frail','Heavy','Muscular','Slim'] },
  { id:'build2', name:"Victim's Build 2",
    options:['Disfigured','Fit','Large','Short','Small','Tall'] },
  { id:'clothing', name:"Victim's Clothing 1",
    options:['Casual Wear','Costume','Formal Suit','Nightwear','Sportswear','Uniform'] },
  { id:'clothing2', name:"Victim's Clothing 2",
    options:['Bizarre','Elegant','Naked','Neat','Shabby','Untidy'] },
  { id:'expression', name:"Victim's Expression 1",
    options:['Angry','Calm','In Pain','Smiling','Surprised','Terrified'] },
  { id:'expression2', name:"Victim's Expression 2",
    options:['Angry','Blank','Frightened','In Pain','Peaceful','Struggling'] },
  { id:'habits', name:"Victim's Habits",
    options:['Bookworm','Drinker','Fitness Freak','Gambler','Smoker','Workaholic'] },
  { id:'identity', name:"Victim's Identity",
    options:['Child','Female','Male','Middle-Aged','Senior','Young Adult'] },
  { id:'occupation', name:"Victim's Occupation 1",
    options:['Chef','Doctor','Farmer','Police Officer','Student','Teacher'] },
  { id:'occupation2', name:"Victim's Occupation 2",
    options:['Boss','Professional','Retired','Student','Unemployed','Worker'] },
  { id:'weather', name:'Weather',
    options:['Clear','Foggy','Rainy','Snowy','Stormy','Windy'] },
  { id:'weather2', name:'Weather (2)',
    options:['Cold','Dry','Hot','Rainy','Stormy','Sunny'] },
  { id:'witnesses', name:'Witnesses',
    options:['A Child','An Animal','None','One Person','Security Camera','Several People'] }
];

/* Tiles bots consider worth swapping in when the FS draws one */
const USEFUL_TILES = [
  'sounds','blood','weaponfound','corpse','position','scene','behavior',
  'smell','trace','witnesses','incident','motive'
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