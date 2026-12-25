# Waylight: redesign for approval

Status: **proposal, nothing here is built.** The story in `STORY.md` is unchanged. This document replaces
the way Act I plays and looks. Once you approve it (or mark it up), I build it; the remaining acts get the
same treatment, one act at a time, each approved before it is built.

A walkable test of the new look is in `proto/look/index.html`.

---

## 1. What was wrong

The first build had one idea: wait for the wind to drop, run to the next rock. Every chapter asked that
same question with a different prop. That is a timing exercise, and it was drawn with flat shapes and a
dog that slid rather than walked.

What makes the best games in this genre work is something else:

- **Every challenge is a one-off.** It has its own idea, you meet it once (sometimes twice, with a twist),
  and it never comes back.
- **The answer is discovered, never executed.** The first thing you try fails in a way that teaches you
  what the place is really doing.
- **Everything is physical.** Weight, melting, sliding, balance, wind. Nothing is a switch with a door.
- **The animation carries the weight.** You believe the world because the creature in it has mass,
  hesitates, slips and recovers.

The redesign is built on those four rules.

## 2. The rules of the new design

1. **No idea is used more than twice.** Once to discover it, at most once more turned inside out.
2. **Wind is weather, not the puzzle.** It complicates about one challenge in three, and each time the
   answer to it is different (your own body, a hole you dig, a herd, a tailwind, or choosing to spend flame).
3. **Every challenge has a wrong answer that looks right.** The obvious move fails, visibly and fairly,
   and the failure shows the clue.
4. **Clues are in nature.** Snapped saplings point down an avalanche path. Fish gather where ice is thin.
   Reindeer graze into the wind. Nothing is signposted.
5. **A kindness in every chapter.** One challenge per chapter is helping an animal. It costs time, it is
   never rewarded on the spot, and it pays back later. This is the story's tone, played instead of told.
6. **Failing is quiet.** The light goes out, the dark closes, you are back at the start of that challenge
   within two seconds. No gore, ever.

## 3. The two-body rule (the heart of it)

There are two things on screen that must both arrive: an old dog and a flame. They need different things.

| | With the lantern in his mouth | Having set it down |
|---|---|---|
| He can | walk, wade ankle-deep, see | bark, dig, sniff, crawl, climb, jump properly, swim a few strokes |
| He cannot | bark, dig, sniff, climb, squeeze through gaps | see more than silhouettes; and the flame is alone |

The lantern also goes places he cannot: it slides on ice, rides on things, hangs from things. So most
challenges become: *how do I get both of us past this, when we cannot go the same way?*

His tools, all a dog's:

- **Body.** Standing upwind of the lantern shelters it. He is the first windbreak the player ever uses.
- **Dig.** Snow is a real material. Dug snow goes behind him and piles up; holes drift full again in wind.
- **Bark.** Brings down loaded snow, moves animals, and on ice or in a ravine it comes back as an echo
  that shows what is thick, thin, loaded or hollow.
- **Nose.** Hold still and sniff: scent shows as faint threads on the air, each thing its own colour
  (the child is pale gold). Scent travels on the wind, so a trail can only be read from downwind, and
  animals can only smell him from downwind too.
- **The flame.** Melts ice and frost, throws shadows, draws fish, frightens deer, and can free frozen things.

## 4. Look and animation

What the look test shows (walk it, dig, set the light down, wait for a gust):

- **The dog** is a jointed skeleton, not a sprite. Four legs with knees, each foot planted on the real
  slope; a four-beat walk that favours one hind leg; weight shift, crouch before a jump, sink on landing;
  ears, tail and the red cloth on springs so they lag and settle; breath clouds; he blinks, looks round
  when idle, leans and lowers his head into wind, and his fur lifts.
- **The lantern** hangs from his mouth and swings as a true pendulum, so it tells you how he is moving.
- **Wind you can read.** A gust is a front that crosses the forest: the far trees bend first, then the
  near ones, then it reaches you. Snowfall bends with it. Behind anything solid the air is still and the
  snow falls straight. That still pocket is computed from the actual shape of the ground and objects, so
  a hole you dig is sheltered because it is a hole, not because a rule says so.
- **Light.** One warm light in a cold blue world. Snow glitters inside its reach, flakes turn gold as
  they cross it, the dog casts a long shadow away from it, and a lantern in a hole lights only the hole.
- **Depth.** Five layers of forest thinning into mist, a moon behind moving cloud, and dark trunks
  passing close to the lens.

What it does not have yet, and the build would: sound, turning animation, climbing, swimming, and a
finished pose for digging (it is rough in the test). The dog's drawing is still simple; if you later
bring in an illustrator, this skeleton can wear their artwork.

It stays far from Limbo's look on purpose: colour instead of black and white, warm light instead of
grey haze, a soft illustrated animal instead of a silhouette boy.

## 5. Act I, challenge by challenge

Each entry: what you see, the wrong answer, the idea, and how it is done.
Act I runs about 45 minutes: 21 challenges, two to three minutes each.

### Chapter 1. The Pines

**1.1 The buried light.** *(no way to fail; teaches body-as-shelter)*
Black screen, wind. A shape shakes off snow: the dog. No light anywhere except a faint amber stain
under a drift by the overturned sled. Dig it out. The flame is a pinhead and the wind is taking it.
There is nothing to hide behind. The only solid thing here is him: step to the windward side and his
body stops the wind; his fur streams, the flame stands up, and the forest appears for the first time.
A small red mitten lies by the sled. Sniff it: pale gold. That colour is the child for the rest of the game.

**1.2 The hollow.**
An open slope, a gust coming through the trees, nowhere to stand. *Wrong answer:* dig a hole anywhere;
the spoil lands downwind and the hole drifts full in seconds. *Idea:* face the wind when you dig, so the
heap lands upwind and becomes the wall. Set the light in the hollow and lie across it.

**1.3 The bough lift.**
A rock step the dog can scramble up alone but not with the lantern in his mouth. Beside it a spruce
bough, bent to the ground under its snow. *Wrong answer:* bark to clear the snow while the lantern sits
below; the load falls on the flame. *Idea:* loaded boughs hang, unloaded boughs spring up. Hook the
lantern on the bough's tip, climb the step alone in the dark, and bark from above. The snow slides, the
bough lifts the swinging lantern up to him.

**1.4 Two trails.**
The child's footprints are drifted over and the wood forks. *Wrong answer:* follow the clear prints to
the left; they are a fox's and lead out onto an overhang of snow above a gully. *Idea:* scent rides the
wind. Sniffing at the fork shows nothing, because the wind is carrying the scent away from him. Circle
to the downwind side, set the light in a hollow, sniff again: a gold thread runs along the right path.

**1.5 The hung pine.**
A gully too wide to jump. A dead pine has fallen halfway across and is caught in the top of a living
spruce, whose boughs are heavy with snow. *Wrong answer:* walk out along the leaning trunk; it sags and
slides back. *Idea:* the same bough rule, at full size. Bark the snow out of the living spruce from the
right side: its crown springs upright and lets go of the dead trunk, which drops across the gully.
Stand on the wrong side and it lands on the lantern. Then cross it: iced bark, a gust halfway, and the
stubs of its branches are the only shelter.

**1.6 The windfall.** *(set-piece, on your feet)*
The storm peaks and the old wood starts to go down. Trees creak, shed their snow, and fall with the
wind, toward the way he came. A tree about to fall is death; a tree that has just fallen is the best
shelter in the forest. Read the creak and the falling snow, get past each one before it goes, and use
each fallen trunk as the wall for the next gust. Ends at the first lamp.

**The lamp.** The lamp hangs high. He rears against the post and pulls the keeper's bar down with his
teeth; the lamp comes down to him; he touches the lantern to it. *Memory, found thing: as in STORY.md.*

### Chapter 2. The Meadow

The family's reindeer, loose since the valley emptied. He is a herding dog. This chapter is herding.

**2.1 Upwind, downwind.**
A herd blocks a sunken lane. *Wrong answer:* bark; they bolt in every direction and one knocks the
lantern into the ditch. *Idea:* they move away from his smell, slowly, and they can only smell him when
he is upwind of them. Where he stands relative to the wind steers them without a sound.

**2.2 The frozen gate.**
A stone fold with a gate iced shut, and beyond it a drift too deep to wade. The lantern must sit at the
hinge to thaw it, but it takes time, a gust is due, and the herd is on the far side of the fold. So:
build the flame a hollow at the hinge, leave it, go round in the dark, bring the herd by scent, and
have them at the gate as it gives. They push through and trample the drift into a trench he can walk.

**2.3 The bell doe.** *(the kindness)*
The herd will not leave a place in the snow. The doe that wears the bell has gone through a crust into
a hollow and cannot climb out. There is no puzzle trick: dig. Heap snow into the hollow until it is a
ramp. It takes a full minute of digging while gusts come through. She walks out and the herd follows
the bell.

**2.4 The snow dam.**
A brook too deep and fast to wade with a flame. *Wrong answer:* the snow bridge downstream; it carries
him but not twice, and not with a herd behind. *Idea:* upstream the banks pinch. Dig the bank's snow
into the water: a dam grows, the bed below drains, and stones appear. The dam darkens, bulges and
leaks; when it goes, it goes as a wave. Cross before it does. Something lies on the drained bed.

**2.5 The open mile.** *(set-piece)*
A mile of bare meadow in full storm. Not a rock on it. *Idea:* reindeer walk into the wind, and they
follow the bell. The doe he dug out leads them across, and the herd is a moving wall. He walks in the
still air behind them. Too close and the flame frightens them apart; too far and the wind closes in
behind. A ditch splits them, stragglers stop, gusts bunch them tight and thin the shelter. A single
bark and the wall is gone.

**The lamp.** The post is drifted to its neck. Dig it out first.

### Chapter 3. The Lake

Out on the ice the wind swings round and comes from behind. Everything learned about it is now backwards.

**3.1 The singing ice.**
The ice is all one colour in the dark. Set the lantern down and bark: the bark runs out across the lake
and comes back. Thick ice answers with a long bright ring; thin ice gives a dull, short one. But the
lantern is melting what it stands on the whole time, so each listening costs you the place you listened from.

**3.2 The swan.** *(the kindness)*
A whooper swan is frozen into the ice by its feet and breast, alive. *Wrong answer:* set the lantern
beside it; the melt frees the bird and drops the lantern through. *Idea:* thaw it from a plank left by
the fishermen, and stand upwind so the flame holds. It takes two gusts. The swan goes up into the dark.
For the rest of the lake, where the swans sit is where the water is open.

**3.3 The lead.**
A crack of black water, too wide to jump. In calm air it drifts open; when the wind gets behind the
ice sheet it pushes the gap shut for a few seconds. *Idea:* the only time to cross is in the gust, in
the open, the one thing the game has taught you never to do. Come to the edge with a full flame, spend
it on purpose, jump as the edges meet, and get it into the lee of the pressure ridge on the far side
before it dies.

**3.4 The ice boat.**
A fisherman's sail-sledge, frozen in by its runners. Ahead, a wide belt of ice far too thin to walk.
*Idea:* a load moving fast crosses ice that would never hold it standing still. Thaw the runners (which
means the flame is outside, in the wind, while you work), dig out the brake, get the lantern into the
boat's locker, and the tailwind takes it. He rides the bow and steers by dragging a paw. The ice
breaks behind the runners all the way. Jump before the ridge.

**3.5 The breakup.** *(set-piece)*
The sheet breaks into floes. A floe tips toward whatever is heaviest, and a lantern set down on a tilted
floe slides into the lake. *Idea:* two bodies, one seesaw. A fisherman's wind-screen frozen into the
floe is both the sail and the only shelter: the lantern goes in its lee at one end, so he must stand at
the other, in the weather, to keep the floe level while the wind drives it across. Three floes, each
smaller. The last one he has to leave at a run.

**The lamp** stands on a rock in the lake. Under the clear ice around it you can see the old causeway,
and other lamp posts, drowned. (The dam, Act IV.)

### Chapter 4. The Ravine

**4.1 The runout.**
A slope loaded with snow hangs over the path, and the path ahead is walled by an old drift. *Wrong
answer:* shelter in the nearer rock alcove and bark; the slide buries it. *Clue:* every sapling near
that alcove is snapped and pointing downhill. The far alcove has an old unbroken tree at its mouth.
Bark from there. The debris cone that comes down is the ramp over the drift.

**4.2 The timber slide.**
The path drops down a cliff by a goat track he can only manage without the lantern. Beside it, the
woodcutters' log slide, with a sledge held at the top by a brake frozen solid. *Idea:* the lantern
lights its own fuse. Set it on the sledge and its warmth begins to free the brake. In the seconds
before it goes he must be down the goat track in the dark and at the foot of the slide, because the
lantern will arrive in the open wind and needs his body in front of it. Better still: go down first
and dig it a place to land.

**4.3 The giant.**
A lynx with a den on the ledge. She will not be passed, and she is not afraid of an old dog.
*Wrong answer:* walk at her with the light; she swats it into the ravine. *Idea:* shadow. Set the
lantern low on the path behind him. The closer he stands to the flame, the larger his shadow on the
ravine wall beside her. To look bigger he has to back away from her, toward the light. At the right
spot the shadow fills the cliff, and she goes. Nothing is hurt.

**4.4 The crust.**
A snow bridge over a cleft. His bark comes back dull: it will not carry him standing. *Idea:* spread
the weight, and send the light ahead. The crust is glazed, so a lantern shoved with the nose slides.
Shove too softly and it stops in the middle; too hard and it goes past the boulder on the far side and
sits in the wind. Then cross on his belly, slowly, as the gust arrives.

**4.5 The lamp, and the bridge.** *(set-piece)*
As in the story: the fourth lamp shows the tracks pointing back the way he came, and lighting it brings
the mountain down. The covered bridge is the only way out. The blast of air ahead of the avalanche
slams its shutters open and shut; the flame lives only in the bays where they are closed. The spans
drop behind him one at a time.

## 6. What stays, what goes

- **Stays:** the story, the four places of Act I, the lamp-memory-found-thing ending of each chapter,
  the controls on a phone (walk, jump, light, bark; dig and sniff are added as hold-actions).
- **Goes:** the "wait for calm, run to the rock" loop, the flat art, and all four built levels. The
  engine code (levels as data, the automated play-through test, the phone packaging) is kept.
- **Still never appears:** crates to push, ropes to swing on, traps, spiders or monsters, saws,
  electricity, magnets, gravity tricks, hostile people.

## 7. What I need from you

1. **The look.** Is the look test the right direction? What is still missing for you?
2. **The two-body rule.** Is dog-and-flame-apart the right heart for the puzzles?
3. **The 21 challenges.** Mark any that feel weak, too close to something you have seen, or too hard for a phone.
4. **Order of work.** I suggest building Chapter 1 complete, to finished quality, and showing you that
   before touching Chapter 2.
