# =============================================
#   ESCAPE FROM STATION KEPLER-9
#   A text adventure game for the terminal.
#   Uses only built-in Python - no installs needed.
#   Run it with:  python adventure.py
# =============================================

# "import" loads extra tools that come built into Python.
import random   # lets us pick things at random and roll the dice
import time     # lets us measure how many seconds have passed
import json     # lets us save data to a file and read it back
import os       # lets us check whether a file exists

# ---------------------------------------------
# THE MAP
#
#               [Escape Pod Bay]
#                      |
#               [Observation Deck]   (UP the ladder)
#                      |
#   [Crew Quarters] - [Corridor] - [Captain's Office]
#                      |
#                  [Galley]          [Armory] (DOWN the ladder)
#
# You start in the Crew Quarters. The Corridor connects everything.
# The 4 rooms to explore: Captain's Office, Armory, Galley, Observation Deck.
# ---------------------------------------------

# ---------------------------------------------
# THE ROOMS
# Each room is a dictionary (a set of labelled values):
#   "description" - what the player sees
#   "item_text"   - a sentence for each item, shown ONLY while it's still here
#   "exits"       - which direction leads to which room
#   "items"       - things the player can pick up
#   "hidden"      - items hidden UNDER or BEHIND things. MOVE or SEARCH
#                   the thing to find what's hidden there.
#   "scenery"     - things you can EXAMINE (but not take)
#   "actions"     - fun things you can DO here, sorted by verb.
#                   An empty name "" matches anything, so "listen" works.
#   "dark"        - (optional) True if you need a FLASHLIGHT to see
#
# TIP: "\n" inside a string means "start a new line here".
# ---------------------------------------------
rooms = {
    # --- THE BEDROOM (where you start) ---
    "Crew Quarters": {
        "description":
            "Your bedroom. Eleven years in a room the size of a wardrobe.\n"
            "Above you, the emergency light pulses red, turning your LAUNDRY\n"
            "pile into what looks like a crime scene. A single sock drifts\n"
            "past your nose in zero gravity, slowly, like it's judging you.\n"
            "To your left, your sleeping bag is velcroed to the wall, still\n"
            "shaped like you. To your right, 4,015 tally marks are scratched\n"
            "into the wall. Your pillow is being slowly sucked into the air\n"
            "vent. The vent is winning.\n"
            "A door leads EAST.",
        "item_text": {
            "note": "A crumpled NOTE is taped to the wall above your bunk.",
        },
        "exits": {"east": "Corridor"},
        "items": ["note"],
        "hidden": {
            "laundry": {"item": "wrench",
                        "text": "You shove the laundry mountain aside. Underneath, between\n"
                                "a pizza box and a very old sandwich, is a heavy WRENCH!"},
        },
        "scenery": {
            "sock": "Your lucky sock. It has not been lucky.",
            "sleeping bag": "It still has a you-shaped dent in it. It's the comfiest\n"
                            "thing on the station, which is honestly very sad.",
            "bunk": "It still has a you-shaped dent in it. It's the comfiest\n"
                    "thing on the station, which is honestly very sad.",
            "marks": "4,015 tally marks. Around number 3,000 you started drawing\n"
                     "little faces on them. Number 3,002 is crying.",
            "vent": "The vent has swallowed half your pillow. It's making happy\n"
                    "slurping noises.",
            "pillow": "Half of it is inside the vent. The other half has given up.",
            "laundry": "A mountain of clothes. Something hard and heavy is poking\n"
                       "out from underneath it.",
        },
        "actions": {
            "sleep": {"": "You snuggle into your sleeping bag. 'Five more minutes,'\n"
                          "you whisper. The alarm gets louder. Fine. FINE."},
            "pull": {"pillow": "You tug your pillow. The vent tugs back, harder.\n"
                               "You let go. The vent has earned it."},
            "smell": {"": "Old socks, burnt toast and fear. Mostly socks."},
            "listen": {"": "Alarms, the hiss of leaking air, and the vent slowly\n"
                           "chewing your pillow."},
        },
    },

    # --- THE HALLWAY (connects every room) ---
    "Corridor": {
        "description":
            "A long metal tube stretches away from you, humming like an\n"
            "angry fridge. Warning lights spin overhead, and a calm robot\n"
            "voice keeps saying 'Please do not panic' in the least calm\n"
            "voice ever recorded. Every handrail is sticky from eleven\n"
            "years of hands. Someone has drawn a moustache on the safety\n"
            "poster. It was you. It was definitely you.\n"
            "Below you, a ladder leads DOWN to the Armory.\n"
            "Doors lead NORTH (a keycard reader blinks beside it), SOUTH to\n"
            "the Galley, EAST to the Captain's Office and WEST to your room.",
        "item_text": {},
        "exits": {"north": "Escape Pod Bay", "south": "Galley",
                  "east": "Captain's Office", "west": "Crew Quarters",
                  "up": "Observation Deck", "down": "Armory"},
        "items": [],
        "hidden": {},
        "scenery": {
            "poster": "'SAFETY FIRST!' says a smiling astronaut. With your\n"
                      "moustache, he looks like a cartoon villain.",
            "handrail": "Sticky. You don't want to know. You already know. It's jam.",
            "reader": "A keycard reader beside the north door. Its little red\n"
                      "light blinks at you. It looks smug.",
            "hatch": "The round hatch at the top of the ladder, leading up to\n"
                     "the Observation Deck.",
            "lights": "They spin. They flash. They do not help.",
        },
        "actions": {
            "kick": {"door": "You kick the door. Your toe files a complaint."},
            "lick": {"handrail": "Jam. Eleven-year-old jam. Strawberry, probably."},
            "listen": {"": "Alarms. The robot voice. The station creaking like an\n"
                           "old ship."},
            "smell": {"": "Hot metal and old jam."},
        },
    },

    # --- THE CAPTAIN'S OFFICE (the keycard is here!) ---
    "Captain's Office": {
        "description":
            "Six monitors curve around a big chair. Five screens flash red\n"
            "ERROR messages. The sixth is still paused on a cooking show.\n"
            "Coffee blobs float around your head like little brown planets.\n"
            "The wall is covered in sticky notes: 'DO NOT PRESS',\n"
            "'SERIOUSLY, DO NOT PRESS' and 'WHO PRESSED IT'. Below them is\n"
            "a big red BUTTON.\n"
            "A door leads WEST.",
        "item_text": {
            "keycard": "The Captain's KEYCARD is right there, within reach.",
        },
        "exits": {"west": "Corridor"},
        "items": ["keycard"],
        "hidden": {},
        "scenery": {
            "captain": "The Captain, slumped in the chair, still holding the\n"
                       "keycard. Even now, they somehow look disappointed in you.",
            "monitor": "Five screens say ERROR. The sixth shows a chef frozen\n"
                       "mid-flip, with a pancake in the air.",
            "screen": "Five screens say ERROR. The sixth shows a chef frozen\n"
                      "mid-flip, with a pancake in the air.",
            "notes": "'DO NOT PRESS.' 'SERIOUSLY, DO NOT PRESS.' 'WHO PRESSED IT.'\n"
                     "And in tiny writing at the bottom: 'it was Dave'.",
            "button": "A big red button. It has very clearly already been pressed.",
            "coffee": "A wobbly brown blob of coffee. A biscuit is orbiting it\n"
                      "like a tiny moon.",
            "desk": "Jam, crumbs, and a mug that says 'WORLD'S OKAYEST CAPTAIN'.",
        },
        "actions": {
            "push": {"button": "You press the big red button. A recorded voice says:\n"
                               "'Thank you for pressing. Please stop pressing.'"},
            "drink": {"coffee": "You slurp a floating coffee blob. It's cold, it's old,\n"
                                "and some of it went up your nose."},
            "poke": {"captain": "You poke the Captain with one finger. Nothing.\n"
                                "...Probably nothing."},
            "smell": {"": "Cold coffee, burnt wires and something a bit... off."},
        },
    },

    # --- THE ARMORY (weapons and useful stuff) ---
    "Armory": {
        "description":
            "You climb down into the Armory. Rows of lockers line the walls,\n"
            "and most of them hang open and empty: the crew grabbed what they\n"
            "could on the way to the pods. A target dummy in the corner has\n"
            "'DAVE' written on its face. A big wooden CRATE is pushed against\n"
            "the back wall, marked 'MISC - DO NOT OPEN (DAVE)'.\n"
            "On the wall is an emergency oxygen tap with a fat lever\n"
            "marked REFUEL.\n"
            "The ladder leads back UP.",
        "item_text": {
            "stun baton": "A STUN BATON is still clipped into a weapon rack.",
            "flashlight": "A FLASHLIGHT rolls back and forth on a shelf.",
            "magnetic boots": "A pair of MAGNETIC BOOTS is stuck to the floor, waiting.",
        },
        "exits": {"up": "Corridor"},
        "items": ["stun baton", "flashlight", "magnetic boots"],
        "hidden": {
            "crate": {"item": "rubber chicken",
                      "text": "You heave the crate away from the wall. It tips over, and\n"
                              "out tumbles... a RUBBER CHICKEN. Of course. Dave."},
        },
        "scenery": {
            "lockers": "Empty, empty, empty, one sad sock, empty.",
            "dummy": "A target dummy with 'DAVE' scribbled on it. It's covered\n"
                     "in dents. The crew REALLY didn't like Dave.",
            "crate": "A heavy crate: 'MISC - DO NOT OPEN (DAVE)'. Something\n"
                     "inside squeaks when the station shakes.",
            "tap": "An emergency oxygen tap. Pull the REFUEL lever for air.",
            "lever": "An emergency oxygen tap. Pull the REFUEL lever for air.",
        },
        "actions": {
            "open": {"crate": "The lid is nailed shut. It's not too heavy, though.\n"
                              "Maybe you could MOVE it?"},
            "kick": {"dummy": "You kick the Dave dummy. It wobbles. You feel great."},
            "push": {"dummy": "You punch the Dave dummy. It wobbles. You feel great."},
            "listen": {"": "Lockers creaking. And, from the crate, a tiny squeak."},
            "smell": {"": "Metal, oil and Dave's aftershave."},
        },
    },

    # --- THE KITCHEN ---
    "Galley": {
        "description":
            "The kitchen. Also known as the scene of the Great Food Fight\n"
            "of Year Seven, which nobody has cleaned up since.\n"
            "In the middle of the room, a football-sized blob of space\n"
            "lasagne rotates slowly, like a cheesy moon. The ceiling is\n"
            "carpeted in mashed potato. Cupboard doors bang open and shut\n"
            "with every shudder of the station, and the FRIDGE is labelled\n"
            "'DAVE'S FOOD. TOUCH IT AND YOU WALK HOME.'\n"
            "A door leads NORTH.",
        "item_text": {
            "oxygen canister": "Wedged behind a tower of dehydrated ice cream, an OXYGEN\n"
                               "CANISTER is glinting.",
        },
        "exits": {"north": "Corridor"},
        "items": ["oxygen canister"],
        "hidden": {
            "fridge": {"item": "frying pan",
                       "text": "You heave Dave's fridge away from the wall. Behind it:\n"
                               "crumbs, a lost spoon, a photo of Dave hugging the fridge,\n"
                               "and a heavy iron FRYING PAN. Ooh."},
        },
        "scenery": {
            "fridge": "Dave's fridge. It's held shut with eleven padlocks. It's\n"
                      "not quite flat against the wall. Something is behind it.",
            "lasagne": "A floating football of lasagne, spinning slowly. It has its\n"
                       "own ring of cheese crumbs, like a tiny delicious Saturn.",
            "ceiling": "Mashed potato from the Great Food Fight. If you squint,\n"
                       "someone has written 'DAVE STARTED IT' in it.",
            "ice cream": "Dehydrated ice cream. Flavour: 'Astronaut Neapolitan'.",
            "cupboard": "The cupboards bang open and shut. One is full of ketchup.\n"
                        "Only ketchup. Hundreds of packets.",
        },
        "actions": {
            "open": {"fridge": "You tug at Dave's fridge. Eleven padlocks say no.\n"
                               "A tiny speaker inside says 'DAVE IS WATCHING'.",
                     "cupboard": "You open a cupboard. Forty ketchup packets float out\n"
                                 "and surround you like a small red army."},
            "eat": {"lasagne": "You take a bite out of the floating lasagne. It's very\n"
                               "chewy. You will be chewing it for the rest of the game.",
                    "ice cream": "You crunch some dehydrated ice cream. It tastes like\n"
                                 "cold chalk. Delicious, delicious chalk.",
                    "ketchup": "You suck a ketchup packet dry. For a moment, everything\n"
                               "is fine."},
            "smell": {"": "Lasagne, burnt toast and a hint of Dave's 'special curry'."},
            "listen": {"": "BANG. BANG. The cupboard doors, opening and shutting,\n"
                           "forever."},
        },
    },

    # --- THE OBSERVATION DECK (dark - bring a flashlight!) ---
    "Observation Deck": {
        "description":
            "Your flashlight beam sweeps across a huge curved window full of\n"
            "stars. The planet below glows blue and green. A big brass\n"
            "TELESCOPE points out into space, and a squashy BEANBAG floats\n"
            "in the corner, tied to the floor with a string.\n"
            "The ladder leads back DOWN.",
        "dark": True,
        "item_text": {
            "diary": "On the beanbag lies the Captain's DIARY.",
            "oxygen canister": "An OXYGEN CANISTER is strapped to the wall.",
        },
        "exits": {"down": "Corridor"},
        "items": ["diary", "oxygen canister"],
        "hidden": {},
        "scenery": {
            "window": "Stars. Millions of them. For a second, you forget you're\n"
                      "about to suffocate.",
            "telescope": "You peek through the telescope. Far away, a tiny orange\n"
                         "escape pod is drifting toward the planet. Dave's, probably.",
            "beanbag": "The Captain's beanbag. Strictly off-limits. Very squashy.",
            "planet": "Home. Blue and green and full of air.",
        },
        "actions": {
            "sit": {"beanbag": "You sink into the beanbag. It's SO comfy. Then you\n"
                               "remember the station is falling apart."},
            "listen": {"": "Total silence. It's the quietest room on the station."},
        },
    },

    # --- THE ESCAPE ROOM (literally) ---
    "Escape Pod Bay": {
        "description":
            "Icy air rushes past your ears toward a crack in the far wall,\n"
            "which whistles a tune that sounds suspiciously like a funeral\n"
            "march. In the middle of the bay sits the last escape pod:\n"
            "small, round and bright orange, like a very brave satsuma.\n"
            "Through its window you can see a whoopee cushion on the seat.\n"
            "On the pod's launch panel, a 4-digit keypad glows patiently.\n"
            "Type LAUNCH to use it.\n"
            "A door leads SOUTH.",
        "item_text": {},
        "exits": {"south": "Corridor"},
        "items": [],
        "hidden": {},
        "scenery": {
            "keypad": "A 4-digit keypad on the launch panel. Type LAUNCH to use it.",
            "pod": "Round, orange and just big enough for one person and one\n"
                   "whoopee cushion.",
            "cushion": "A whoopee cushion with 'WELCOME HOME!' written on it.",
            "crack": "A crack in the wall, whistling away. Small for now.",
        },
        "actions": {
            "sit": {"cushion": "PFFFRRRT. You haven't even launched yet and you've\n"
                               "already lost your dignity."},
            "touch": {"crack": "Your finger gets sucked against the crack with a little\n"
                               "SHHHP. You yank it back. Ow."},
            "listen": {"": "The crack whistles. It's definitely a funeral march now."},
        },
    },
}

# ---------------------------------------------
# ITEMS
# ---------------------------------------------
# What the game says when you pick each item up
pickup_messages = {
    "note": "You peel the crumpled note off the wall. It's in your own\n"
            "handwriting, and there's a ketchup stain on it. Classic you.",
    "keycard": "You slide the keycard out of the Captain's stiff fingers.\n"
               "They don't move. Phew.",
    "oxygen canister": "You grab the oxygen canister. It's labelled\n"
                       "'EMERGENCY AIR - NOT A SNACK'. Someone has bitten it anyway.",
    "stun baton": "You unclip the stun baton. It crackles with blue sparks.\n"
                  "You feel 40% braver.",
    "flashlight": "You grab the flashlight and click it on. Light! Glorious light!",
    "magnetic boots": "You pull on the magnetic boots. CLUNK. CLUNK. Your feet now\n"
                      "stick to metal floors. You feel very heavy and very safe.",
    "wrench": "You pick up the wrench. It's heavy, it's greasy, and it\n"
              "would really hurt to get hit with.",
    "frying pan": "You grab the frying pan. It's the perfect weight for\n"
                  "bonking things.",
    "rubber chicken": "You pick up the rubber chicken. It squeaks. You are now\n"
                      "armed. Technically.",
    "diary": "You pick up the Captain's diary. It has a padlock, but the\n"
             "padlock is made of chocolate and someone has eaten it.",
}

# What the game says when you EXAMINE an item
item_descriptions = {
    "note": "A crumpled note in your own handwriting. Type READ NOTE.",
    "keycard": "The Captain's keycard. It opens the north door in the corridor.",
    "oxygen canister": "Emergency air. Type USE OXYGEN CANISTER when you need it.",
    "stun baton": "A stun baton. Good for hitting things that need hitting.",
    "flashlight": "A sturdy flashlight. Dark rooms are no problem now.",
    "magnetic boots": "Magnetic boots. They stick to metal, so you're much harder\n"
                      "to blow away.",
    "wrench": "A big heavy wrench. Good for fixing things. Or for hitting them.",
    "frying pan": "A cast-iron frying pan. Makes a lovely BONNNG sound.",
    "rubber chicken": "A rubber chicken. It squeaks. It is, somehow, a weapon.",
    "diary": "The Captain's diary. Type READ DIARY.",
}

# Items you can fight with, and what happens when you use each one
WEAPONS = {
    "stun baton": "ZZZZAP! The stun baton lights the Captain up like a\n"
                  "Christmas tree. They drop like a sack of potatoes.",
    "wrench": "BONK! The wrench catches the Captain right on the head.\n"
              "They spin away and crumple against the wall.",
    "frying pan": "BONNNNNG! The frying pan rings like a bell. The Captain's\n"
                  "eyes go cross-eyed, and they fold up on the floor.",
    "rubber chicken": "SQUEAK! You whack the Captain with the rubber chicken.\n"
                      "They are SO confused that they just... lie back down.",
}

# ---------------------------------------------
# RANDOM EVENTS
# Sometimes something happens when you walk into a room.
# Each event is (what happens, how much oxygen it changes by).
# ---------------------------------------------
RANDOM_EVENTS = [
    ("The station lurches! You bounce off the ceiling. Ow.", 0),
    ("A pipe bursts right next to you! Air hisses out. (-1 oxygen)", -1),
    ("The lights cut out for a second. When they come back, a floating\n"
     "spoon is staring at you.", 0),
    ("The robot voice says: 'Reminder: today is Taco Tuesday.'\n"
     "It is not Tuesday.", 0),
    ("Something BANGS against the outside of the station. You decide\n"
     "not to think about it.", 0),
    ("A floating coffee blob splats right in your face. Refreshing!", 0),
    ("You catch your breath behind a handrail. Your gauge ticks up. (+1 oxygen)", 1),
]
EVENT_CHANCE = 0.3       # 0.3 means a 30% chance every time you change rooms

# ---------------------------------------------
# UNDERSTANDING WHAT THE PLAYER TYPES
# ---------------------------------------------
# Little words we can ignore: "take THE note" works like "take note"
FILLER_WORDS = ["the", "a", "an", "at", "to", "on", "in", "into", "with", "some",
                "it", "behind", "under", "away"]

# Short ways to say directions: "n" or "north" means "go north"
DIRECTIONS = {"n": "north", "s": "south", "e": "east", "w": "west",
              "u": "up", "d": "down",
              "north": "north", "south": "south", "east": "east",
              "west": "west", "up": "up", "down": "down"}

# Different words that mean the same thing as one of our commands
VERB_SYNONYMS = {"grab": "take", "get": "take",
                 "x": "examine", "inspect": "examine", "check": "examine",
                 "press": "push", "hit": "push", "shove": "push",
                 "lift": "move", "shift": "move", "drag": "move",
                 "sniff": "smell", "hear": "listen"}

# Whole commands that mean the same as another command
COMMAND_ALIASES = {
    "i": "inventory",
    "read": "read note",
    "use canister": "use oxygen canister",
    "use oxygen": "use oxygen canister",
    "enter pod": "launch", "use keypad": "launch", "enter code": "launch",
    "open hatch": "go up", "climb ladder": "go up", "climb up": "go up",
    "climb down": "go down",
    "pull lever": "refuel", "pull refuel": "refuel", "use tap": "refuel",
}

# What to say if the player tries a verb on something with no special reply
GENERIC_REPLIES = {
    "open": "It doesn't open. Or it does, and you're just not strong enough.",
    "push": "You push it. Nothing happens. You feel a bit silly.",
    "pull": "You pull it. It doesn't budge.",
    "move": "You try to move it. It stays exactly where it is, out of spite.",
    "search": "You search around. You find dust, and some of your dignity.",
    "eat": "You think about eating it. Even by space station standards: no.",
    "drink": "That is not a drink.",
    "touch": "You poke it. It doesn't poke back.",
    "poke": "You poke it. It doesn't poke back.",
    "lick": "You lick it. It tastes of space and regret.",
    "kick": "You kick it and spin slowly backwards across the room.",
    "sit": "You try to sit on it, but you just float off. Zero gravity!",
    "smell": "It smells like everything else here: socks and panic.",
    "listen": "Alarms. Lots and lots of alarms.",
    "sleep": "Now? NOW? The station is falling apart!",
    "throw": "You throw it. It floats back and bonks you on the head.",
}

# ---------------------------------------------
# GAME SETTINGS
# ---------------------------------------------
current_room = "Crew Quarters"   # where the player starts
inventory = []                   # the player's items (starts empty)
oxygen = 18                      # actions use oxygen. 0 = game over!
SECRET_CODE = "4721"             # the code that launches the escape pod
game_over = False                # becomes True when the player wins or loses
REACT_TIME = 5                   # seconds you get to type each timed word
BOOTS_BONUS = 3                  # extra seconds if you're wearing magnetic boots
refuel_used = False              # the Armory oxygen tap only works once

# The save file lives in the same folder as this game file.
# __file__ is the path of this .py file; os.path.dirname gets its folder.
SAVE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "save.json")

# THE DICE ROLLS - decided once, when the game starts.
# random.random() gives a random number between 0 and 1,
# so "< 0.15" is true 15% of the time.
captain_is_zombie = random.random() < 0.15   # 15% chance!
captain_awake = False      # True if the zombie Captain is up and walking
captain_defeated = False   # True once you've knocked the zombie out

deck_breached = random.random() < 0.15       # 15% chance the deck blew off!
deck_sealed = False        # True once you've slammed the hatch shut
survived_breach = False    # True if you survived the breach (secret ending!)


# ---------------------------------------------
# HELPER FUNCTIONS
# A function is a reusable block of code with a name.
# ---------------------------------------------
def show_help():
    """Print the list of commands the player can type."""
    print("""
COMMANDS:
  go north/south/east/west/up/down - move (or just type n, s, e, w, u, d)
  take <item>                      - pick up an item (also: grab, get)
  examine <thing>                  - look closely at something (also: x)
  move <thing> / search <thing>    - shift things around to find stuff
  read <item>                      - read something you're carrying
  use oxygen canister              - refill your oxygen
  inventory                        - see what you are carrying (also: i)
  look                             - describe the room again
  launch                           - use the escape pod keypad
  save                             - save your progress
  help                             - show this list
  quit                             - stop playing

TRY THINGS OUT! For example:
  open fridge, push button, kick door, sit beanbag, eat lasagne,
  touch, lick, poke, drink, smell, listen, sleep...

Looking around and trying things is FREE.
Moving between rooms, taking and using things costs 1 oxygen each.
""")


def clean_command(text):
    """Tidy up what the player typed so it's easier to understand.
    For example "Grab the NOTE" becomes "take note"."""
    text = text.lower().strip()

    # Two-word verbs: turn them into our one-word versions
    if text.startswith("pick up "):
        text = "take " + text[8:]
    if text.startswith("look at "):
        text = "examine " + text[8:]

    # Throw away the little filler words
    words = []
    for word in text.split():
        if word not in FILLER_WORDS:
            words.append(word)
    if not words:            # they typed nothing (or only filler words)
        return ""

    # Swap the first word for its synonym, if it has one
    if words[0] in VERB_SYNONYMS:
        words[0] = VERB_SYNONYMS[words[0]]
    # "look fridge" means "examine fridge" (but "look" on its own stays "look")
    if words[0] == "look" and len(words) > 1:
        words[0] = "examine"

    text = " ".join(words)   # glue the words back together with spaces

    # Directions: "n" -> "go north", "go n" -> "go north"
    if text in DIRECTIONS:
        text = "go " + DIRECTIONS[text]
    elif text.startswith("go ") and text[3:] in DIRECTIONS:
        text = "go " + DIRECTIONS[text[3:]]

    # Whole-command aliases: "enter pod" -> "launch", etc.
    if text in COMMAND_ALIASES:
        text = COMMAND_ALIASES[text]

    return text


def find_item(name, item_list):
    """Find an item in a list, even if the player only typed part of its
    name (e.g. "canister" finds "oxygen canister"). Returns None if not found."""
    if name == "":
        return None
    for item in item_list:
        if name in item or item in name:
            return item
    return None


def get_weapon():
    """Return the first weapon the player is carrying, or None."""
    for weapon in WEAPONS:
        if weapon in inventory:
            return weapon
    return None


def is_too_dark():
    """True if this room is dark and you don't have a flashlight."""
    room = rooms[current_room]
    return room.get("dark", False) and "flashlight" not in inventory
    # .get("dark", False) means: the room's "dark" value, or False if it has none


def describe_room():
    """Print the name, description and items of the current room."""
    room = rooms[current_room]
    print("\n=== " + current_room.upper() + " ===")

    # Dark room and no flashlight? You can't see anything!
    if is_too_dark():
        print("It's pitch black in here. You can feel cold glass somewhere,\n"
              "and hear something humming, but you can't see a thing.\n"
              "You'd need some kind of light.\n"
              "The ladder leads back DOWN.")
        print("Oxygen left: " + str(oxygen))
        return

    print(room["description"])

    # Extra lines that change depending on what has happened in the game
    if current_room == "Corridor":
        if deck_sealed:
            print("Above you, the Observation Deck hatch is sealed with a bright\n"
                  "yellow emergency lock. Your fingers still hurt looking at it.")
        elif deck_breached:
            # The SILENT WARNING SIGNS that the deck has been blown away
            print("Above you, a ladder leads UP to the Observation Deck hatch.\n"
                  "Its little round window is frosted over, and the floating\n"
                  "crumbs near the ceiling all drift slowly toward it.")
        else:
            print("Above you, a ladder leads UP to the Observation Deck hatch.\n"
                  "It's completely dark on the other side of its little window.")

    if current_room == "Captain's Office":
        if captain_defeated:
            print("The zombie Captain is in a heap on the floor, snoring\n"
                  "zombie snores. Best not to wake them.")
        else:
            print("In the chair, slumped over the desk, is the CAPTAIN. They\n"
                  "didn't make it to the pods. They look... very, very still.")
            if captain_is_zombie:
                # The WARNING SIGN that the Captain is a zombie
                print("From the chair comes a low, wet... GROAN.")
            else:
                print("The office is completely silent.")

    # Mention each item ONLY if it's still here
    for item in room["items"]:
        if item in room["item_text"]:
            print(room["item_text"][item])

    if room["items"]:   # an empty list counts as False
        print(">> You can TAKE: " + ", ".join(room["items"]))
    print("Oxygen left: " + str(oxygen))


def examine(thing):
    """Look closely at something in the room, or in your inventory."""
    room = rooms[current_room]

    # Is it an item you're carrying?
    item = find_item(thing, inventory)
    if item:
        print(item_descriptions[item])
        return

    if is_too_dark():
        print("It's too dark to see anything in here.")
        return

    # Is it an item lying in this room?
    item = find_item(thing, room["items"])
    if item:
        print(item_descriptions[item])
        print("(Type TAKE " + item.upper() + " to pick it up.)")
        return

    # Is it part of the scenery in this room?
    for name in room["scenery"]:
        if name in thing:
            print(room["scenery"][name])
            # A creepy extra detail if the Captain is a zombie...
            if name == "captain" and captain_is_zombie and not captain_defeated:
                if "flashlight" in inventory:
                    print("In your flashlight beam, their eyelids flicker. Underneath,\n"
                          "something glows GREEN.")
                else:
                    print("Was that... a twitch?")
            return

    print("You look closely. It's just a normal bit of space station.")


def try_action(command):
    """Try a fun action like "open fridge", "move crate" or "listen".
    Returns True if we understood it, False if we didn't."""
    words = command.split()
    if not words:
        return False
    verb = words[0]
    thing = " ".join(words[1:])   # everything after the verb
    room = rooms[current_room]

    if is_too_dark() and verb != "listen":
        print("You flail around in the dark. You can't see what you're doing.")
        return True

    # MOVING or SEARCHING things might uncover a hidden item!
    if verb in ["move", "push", "search"] and thing != "":
        for name in room["hidden"]:
            if name in thing:
                found = room["hidden"][name]
                print(found["text"])
                room["items"].append(found["item"])   # now it can be taken
                del room["hidden"][name]              # can't find it twice
                return True

    # Special sounds that depend on what's going on
    if verb == "listen":
        if current_room == "Captain's Office" and captain_is_zombie and not captain_defeated:
            print("You hold your breath and listen. From the Captain's chair:\n"
                  "a slow, rattly breath. And a groan. Dead people don't groan.")
            return True
        if current_room == "Corridor" and deck_breached and not deck_sealed:
            print("Under the alarms, very quietly, something above you is\n"
                  "whistling.")
            return True

    # Does this room have a special reply for this verb and thing?
    if verb in room["actions"]:
        for name in room["actions"][verb]:
            if name in thing:     # "" is inside every string, so it always matches
                print(room["actions"][verb][name])
                return True

    # If not, give a general reply for that verb
    if verb in GENERIC_REPLIES:
        print(GENERIC_REPLIES[verb])
        return True

    return False


def timed_word(word, seconds):
    """Show a word, then check the player types it fast enough.
    Returns True if they typed it right in time, False if not."""
    print("\n   >>> " + word + " <<<")
    start = time.time()                        # the time right now
    answer = input("   > ").strip().upper()
    seconds_taken = time.time() - start        # how long they took

    if seconds_taken > seconds:
        print(f"   Too slow! ({seconds_taken:.1f} seconds)")
        return False
    if answer != word:
        print("   Wrong move!")
        return False
    return True


def zombie_fight():
    """The zombie Captain attacks! Returns "won", "fled" or "dead"."""
    print("'BRAAAINS,' groans the Captain. 'Also... PROMOTIONS...'")
    print("A cold hand clamps around your wrist!")

    weapon = get_weapon()
    if weapon:
        print(f"\nGood thing you brought the {weapon}! Type SWING to hit them!")
        print(f"You have {REACT_TIME} seconds. Press Enter when you're ready...")
        input()
        if timed_word("SWING", REACT_TIME):
            print("\n" + WEAPONS[weapon])
            return "won"
        return "dead"

    print("\nYou've got nothing to fight with! Type RUN to yank your arm free!")
    print(f"You have {REACT_TIME} seconds. Press Enter when you're ready...")
    input()
    if timed_word("RUN", REACT_TIME):
        print("\nYou rip your wrist free and dive out the door. Behind you,")
        print("the Captain slowly staggers to their feet...")
        print("You'll need something to hit them with before you go back.")
        return "fled"
    return "dead"


def vacuum_trap():
    """The Observation Deck has been blown off the station!
    Returns True if the player survives, False if they don't."""
    seconds = REACT_TIME
    print("\n=== OBSERVATION DECK ===")
    print("You spin the wheel and the hatch flies open with a BANG.")
    print("There is no Observation Deck. There is a giant hole where")
    print("the Observation Deck USED to be, and on the other side of it")
    print("is the whole of outer space, looking at you.")
    print("\nWHOOOOOOSH! The air rushes out, and you go with it.")
    print("Socks, crumbs and a very surprised biscuit fly past you.")
    print("At the last second you grab a loose bundle of wires.")
    print("You're dangling over the stars by ONE hand.")

    if "magnetic boots" in inventory:
        seconds = REACT_TIME + BOOTS_BONUS
        print("\nCLUNK! Your magnetic boots slam onto the metal hatch frame.")
        print("They're holding you! That gives you a bit more time.")

    print("\nClimb back along the wires before you freeze!")
    print(f"Type each word exactly as shown. You have {seconds} seconds")
    print("for each one. Press Enter when you're ready... if you dare.")
    input()

    # Four climbing moves, each a random word from this list
    climb_words = ["GRAB", "PULL", "REACH", "HOLD", "CLIMB", "SWING"]
    progress = [
        "You haul yourself along the wires. Your arms are screaming.",
        "Frost is creeping over your gloves. Keep going!",
        "Halfway! A wire snaps right next to your hand. Don't look down.",
        "Your fingers touch the hatch frame!",
    ]

    for step in range(4):           # repeats 4 times: step = 0, 1, 2, 3
        word = random.choice(climb_words)
        if not timed_word(word, seconds):
            return False            # failed - space wins
        print("   " + progress[step])

    # The last move: shut the hatch
    print("\nYou tumble back through the hatch into the corridor!")
    print("The hatch is still open and the air is still roaring out.")
    print("Press it SHUT, now!")
    if not timed_word("SHUT", seconds):
        return False

    print("\nYou throw your whole body against the hatch. CLANG! It slams")
    print("shut and the yellow emergency lock snaps down. The roaring stops.")
    print("You float in the corridor, gasping, hugging a handrail like")
    print("it's your best friend. It is now your best friend.")
    return True


def random_event():
    """Maybe make something happen. Returns how much oxygen changes."""
    if random.random() < EVENT_CHANCE:
        text, oxygen_change = random.choice(RANDOM_EVENTS)
        print("\n* " + text)
        return oxygen_change
    return 0


def save_game():
    """Write the player's progress to save.json."""
    # Collect everything that can change during the game into one dictionary
    data = {
        "current_room": current_room,
        "inventory": inventory,
        "oxygen": oxygen,
        "refuel_used": refuel_used,
        "captain_is_zombie": captain_is_zombie,
        "captain_awake": captain_awake,
        "captain_defeated": captain_defeated,
        "deck_breached": deck_breached,
        "deck_sealed": deck_sealed,
        "survived_breach": survived_breach,
        # Which items are still lying in each room
        "room_items": {},
        # Which hiding spots haven't been searched yet in each room
        "room_hidden": {},
    }
    for name in rooms:
        data["room_items"][name] = rooms[name]["items"]
        data["room_hidden"][name] = list(rooms[name]["hidden"].keys())

    # "w" means "write". json.dump turns the dictionary into text in the file.
    with open(SAVE_FILE, "w") as file:
        json.dump(data, file, indent=2)
    print("Game saved! Next time you start the game, you can continue from here.")


def load_save():
    """Read save.json and return the saved data as a dictionary."""
    # "r" means "read". json.load turns the text in the file back into a dictionary.
    with open(SAVE_FILE, "r") as file:
        return json.load(file)


# ---------------------------------------------
# START OF THE GAME
# ---------------------------------------------
print("*******************************************")
print("   ESCAPE FROM STATION KEPLER-9")
print("*******************************************")

# Is there a saved game? If so, ask whether to continue it.
continue_game = False
if os.path.exists(SAVE_FILE):
    answer = ""
    while answer not in ["yes", "y", "no", "n"]:   # keep asking until it's yes or no
        answer = input("A saved game was found. Continue it? (yes/no) ").lower().strip()
    continue_game = answer in ["yes", "y"]

if continue_game:
    # LOAD: put every saved value back where it belongs
    save = load_save()
    current_room = save["current_room"]
    inventory = save["inventory"]
    oxygen = save["oxygen"]
    refuel_used = save["refuel_used"]
    captain_is_zombie = save["captain_is_zombie"]
    captain_awake = save["captain_awake"]
    captain_defeated = save["captain_defeated"]
    deck_breached = save["deck_breached"]
    deck_sealed = save["deck_sealed"]
    survived_breach = save["survived_breach"]
    for name in rooms:
        rooms[name]["items"] = save["room_items"][name]
        # Remove any hiding spots that were already searched
        for spot in list(rooms[name]["hidden"].keys()):
            if spot not in save["room_hidden"][name]:
                del rooms[name]["hidden"][spot]
    print("\nWelcome back! You float right back to where you left off.")
    print("(Type HELP if you need a reminder of the commands.)")
else:
    print("You wake up to alarms. Something went BANG in the night, and")
    print("the station is leaking air like a sad balloon. The rest of the crew")
    print("left in the other pods hours ago. Nobody woke you. Rude.")
    print("Get the Captain's keycard, find the last escape pod, and launch")
    print("it before your oxygen runs out.")
    show_help()

describe_room()

# ---------------------------------------------
# THE MAIN GAME LOOP
# This keeps running until game_over becomes True.
# ---------------------------------------------
while not game_over:

    command = clean_command(input("\n> "))

    # =========================================
    # FREE COMMANDS - these don't use oxygen
    # =========================================
    if command == "":
        continue    # "continue" jumps back to the top of the loop

    if command == "help":
        show_help()
        continue

    if command == "quit":
        print("You gave up. Thanks for playing!")
        print("(Tip: type SAVE before QUIT to keep your progress.)")
        break       # "break" leaves the loop completely

    if command == "save":
        save_game()
        continue

    if command == "inventory":
        if inventory:
            print("You are carrying: " + ", ".join(inventory))
        else:
            print("You are not carrying anything.")
        continue

    if command == "look":
        describe_room()
        continue

    if command == "examine":
        print("Examine what? For example: examine fridge")
        continue

    if command.startswith("examine "):
        examine(command[8:])   # everything after "examine "
        continue

    # Fun actions like "open fridge" or "move crate"
    special_commands = ["use oxygen canister", "use keycard", "refuel", "launch"]
    if command not in special_commands and not command.startswith(("go ", "take ", "read ")):
        if try_action(command):
            continue

    # =========================================
    # EVERYTHING ELSE uses 1 oxygen
    # =========================================
    oxygen = oxygen - 1

    # MOVING: "go north", "go east", etc.
    if command.startswith("go "):
        direction = command[3:]   # everything after "go "
        exits = rooms[current_room]["exits"]

        if direction not in exits:
            print("You walk face-first into a wall. You can't go that way.")
            oxygen = oxygen + 1   # mistakes are free - give the air back

        elif exits[direction] == "Escape Pod Bay" and "keycard" not in inventory:
            # The pod bay door is locked unless you have the keycard
            print("The door stays shut. The reader beeps rudely at you.")
            print("It wants the Captain's KEYCARD.")

        # THE OBSERVATION DECK - maybe it's been blown off the station!
        elif exits[direction] == "Observation Deck" and deck_sealed:
            print("The yellow emergency lock is holding the hatch shut.")
            print("You are NOT opening that again. Not for a million biscuits.")
        elif exits[direction] == "Observation Deck" and deck_breached:
            if vacuum_trap():
                deck_sealed = True
                survived_breach = True
                oxygen = oxygen - 3
                print("That cost you a lot of air. (-3 oxygen)")
                print("Oxygen left: " + str(oxygen))
            else:
                print("\nYour fingers are too frozen to hold on. The wires slip")
                print("away, and you drift out into the stars, slowly spinning,")
                print("next to that biscuit. You freeze solid in seconds.")
                print("At least the view is nice.")
                print("*** GAME OVER - you became a very small, very cold moon. ***")
                game_over = True

        # THE ZOMBIE CAPTAIN is up and waiting for you!
        elif exits[direction] == "Captain's Office" and captain_awake and not captain_defeated:
            print("\nYou step into the office. The Captain is standing in the")
            print("middle of the room, swaying, with glowing green eyes.")
            print("They were waiting for you. They lunge!")
            result = zombie_fight()
            if result == "won":
                captain_defeated = True
                current_room = "Captain's Office"
                describe_room()
            elif result == "fled":
                print("You slam the door behind you and lean on it, panting.")
            else:
                print("\nThe Captain pulls you into a big zombie hug.")
                print("You have been promoted to Zombie Crew Member.")
                print("*** GAME OVER - the Captain got you. ***")
                game_over = True

        else:
            # A normal move to another room
            current_room = exits[direction]
            describe_room()
            oxygen = oxygen + random_event()   # maybe something happens!

    # TAKING ITEMS: "take note", "take keycard", "take canister", etc.
    elif command.startswith("take "):
        room_items = rooms[current_room]["items"]
        item = find_item(command[5:], room_items)   # what's after "take "

        if is_too_dark():
            print("You pat around in the dark. You can't find anything.")
            oxygen = oxygen + 1

        # THE ZOMBIE: grabbing the keycard wakes the Captain up!
        elif item == "keycard" and captain_is_zombie and not captain_defeated:
            print("\nYou reach for the keycard. The Captain's eyes snap open.")
            print("They're bright green. That is NOT a normal eye colour.")
            result = zombie_fight()
            if result == "won":
                captain_defeated = True
                room_items.remove("keycard")
                inventory.append("keycard")
                print("You pry the keycard out of the Captain's fingers. Got it!")
            elif result == "fled":
                captain_awake = True
                current_room = "Corridor"
                describe_room()
            else:
                print("\nThe Captain pulls you into a big zombie hug.")
                print("You have been promoted to Zombie Crew Member.")
                print("*** GAME OVER - the Captain got you. ***")
                game_over = True

        elif item:
            room_items.remove(item)   # remove it from the room...
            inventory.append(item)    # ...and add it to the inventory
            print(pickup_messages[item])  # the funny message for this item
        else:
            print("You grab at the air. There's nothing like that to take here.")
            oxygen = oxygen + 1   # mistakes are free - give the air back

    # READING THINGS: "read note", "read diary"
    elif command.startswith("read "):
        oxygen = oxygen + 1       # reading is free
        item = find_item(command[5:], inventory)
        if item == "note":
            print('The note says:\n'
                  '  "Dear Future Me,\n'
                  '   You ALWAYS forget the escape pod code. It is the year\n'
                  '   on the station\'s plaque, written BACKWARDS.\n'
                  '   The plaque says: BUILT 1274.\n'
                  '   Yes, it\'s a weird year. Stop asking.\n'
                  '   Love, Past Me\n'
                  '   P.S. Dave ate your birthday cake."')
        elif item == "diary":
            print("The Captain's diary. The last page says:\n"
                  '  "Day 4,015. Got bitten by the lab hamster. Feeling...\n'
                  '   hungry. Very hungry. If anyone hears me GROAN, do NOT\n'
                  '   touch me without something to hit me with.\n'
                  '   Also, Dave stole my stapler."')
        else:
            print("You don't have anything like that to read. Maybe TAKE it first?")

    # USING THE OXYGEN CANISTER
    elif command == "use oxygen canister":
        if "oxygen canister" in inventory:
            inventory.remove("oxygen canister")
            oxygen = oxygen + 10
            print("PSSSHHHH... You take a huge breath. It tastes faintly of")
            print("lasagne. Oxygen: " + str(oxygen))
        else:
            print("You don't have an oxygen canister.")
            oxygen = oxygen + 1

    # USING THE KEYCARD (a shortcut for opening the north door)
    elif command == "use keycard":
        if "keycard" not in inventory:
            print("You don't have a keycard.")
            oxygen = oxygen + 1
        elif current_room != "Corridor":
            print("There's no keycard reader here. It's in the corridor.")
            oxygen = oxygen + 1
        else:
            print("You swipe the keycard. BEEP! The north door slides open.")
            current_room = "Escape Pod Bay"
            describe_room()

    # THE OXYGEN TAP in the Armory
    elif command == "refuel":
        if current_room != "Armory":
            print("There's nothing here to refuel from.")
            oxygen = oxygen + 1
        elif refuel_used:
            print("You yank the lever again. It makes a sad little 'pff'. Empty.")
        else:
            refuel_used = True
            oxygen = oxygen + 8
            print("You yank the REFUEL lever. FWOOSH! Fresh air pours into")
            print("your tank. It smells like old socks. Best smell ever.")
            print("Oxygen: " + str(oxygen))

    # THE PUZZLE: entering the launch code
    elif command == "launch":
        if current_room != "Escape Pod Bay":
            print("You try to launch yourself. You do a slow, sad somersault.")
        else:
            guess = input("Enter the 4-digit code: ").strip()
            if guess == SECRET_CODE and survived_breach:
                # SECRET WIN - only if you survived the breach!
                print("\nBEEP BEEP... CODE ACCEPTED.")
                print("You collapse into the pod, battered and half-frozen.")
                print("The whoopee cushion doesn't even make a sound. It knows")
                print("what you've been through.")
                print("The pod blasts away. Behind you, the station's lights")
                print("blink out one by one, except for one tiny screen, which")
                print("is still playing the cooking show.")
                print("*** SECRET ENDING: YOU SURVIVED THE VOID! ***")
                game_over = True
            elif guess == SECRET_CODE:
                # NORMAL WIN
                print("\nBEEP BEEP... CODE ACCEPTED. Have a nice day!")
                print("You squeeze into the pod and sit on the whoopee cushion.")
                print("PFFFRRRT. The pod blasts away just as the station")
                print("goes dark behind you. Dignity: lost. Life: saved.")
                if captain_defeated:
                    print("Through the window, you see a green face waving at you")
                    print("from the station. Probably waving.")
                print("*** YOU ESCAPED! YOU WIN! ***")
                game_over = True
            else:
                print("BZZT! Wrong code. The keypad sighs at you.")
                print("Maybe Past You left a clue somewhere...")

    # Anything else
    else:
        print("You mumble that out loud. The station doesn't understand.")
        print("Type HELP for a list of commands.")
        oxygen = oxygen + 1   # mistakes are free - give the air back

    # LOSE: check the oxygen after every action (unless the game already ended)
    if not game_over and oxygen <= 0:
        print("\nYour vision fades as the last of the air runs out...")
        print("Your final thought: 'I never did find out who pressed it.'")
        print("*** GAME OVER - you ran out of oxygen. ***")
        game_over = True
    elif not game_over and oxygen <= 3:
        print("WARNING: Oxygen critically low! The robot voice says")
        print("'Please do not panic.' You panic.")
