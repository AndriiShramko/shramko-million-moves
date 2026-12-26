# What for what: the map of the game

What a player does, what they get or pay for it, why it is so, and where it stands in the code. Everybody may think it through and change it: how, says [the skill change-the-mechanics](../.claude/skills/change-the-mechanics/SKILL.md). In the game the same map is at `GET .../mechanics`, so any AI can answer "what do I get for it", "why does this cost" and "can it be done another way".

**This map can not go stale.** Every number in a table is compared with the code by a test (`cd living/server && node test/run.js mechanics`). Change a number in the code and its row turns red, change the row and the code has to follow. The rules of a row:

- "In the code" holds one or more places, each as `file: words that stand there` (files of `living/server/`) or `file: NAME = value`, which is looked up.
- Every number in the row is written in digits and stands in one of these places. A number that is not in the code has no place here. A place with a number in it stands only once in its file: copy so much of the line that it does.
- "Another way in your own world" says what a player can try today, without changing the game for anybody else. Everything else is tried in an own copy of the game (`npm start` in `living/server`).

## Force

What it costs to be stronger than others. Building costs none of it.

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Come into the game | 100 force, the same for everybody | Who came first is not stronger | `laws.js: L.FORCE = 100` | No, it is the same everywhere |
| Buy more of it | 1 coin gives 1 force for ever, up to 600 | Coins should be good for something, and there is an end to it | `deeds.js: grow: 1 coin gives 1 force forever` `laws.js: L.FORCE_MAX = 600` | No, it is the same everywhere |
| Build something without strength | Free, whatever the size; one player has room for 2000 things, 150 of them moving, and more with every field | Nobody should count while they imagine. The room is only what one server carries | `laws.js: if (t.item` `laws.js: L.MAX_PER_PLAYER = 2000` `laws.js: L.MAX_ALIVE = 150` | Yes, build as you like |
| Shut a way with a real wall | One step of wood costs 0.1 force, stone 0.2, iron 0.4. A hedge and a light wall cost 0 | To keep others out is strength over them | `laws.js: WALL.wood.cost = 0.1` `laws.js: WALL.stone.cost = 0.2` `laws.js: WALL.iron.cost = 0.4` `laws.js: WALL.hedge.cost = 0` | Yes: who may come up the stairs or break things there is your rule (`let`) |
| Dig a moat, lay a bridge | One step of a moat costs 0.12 force, of a bridge 0.05 | The same: a moat shuts the way | `laws.js: COST.moat = 0.12` `laws.js: COST.bridge = 0.05` | Yes: water as a low hedge is free |
| Let a thing hit or shoot | The harder, the faster and the farther, the more force. `make?price=1` tells the price before | Strength costs, and nothing else does | `laws.js: L.HIT = 0.3` | Yes: `let: { hit: 'nobody' }` and nobody fights in your world |
| Ask for too much strength | The strong things come out fewer, then weaker, and never "no" | "Ten instead of a hundred" starts a new idea, "no" ends the play | `laws.js: strength is fitted into the force the player has left` | No, it is the same everywhere |
| Are knocked out | Your person is back after 12 seconds, a walking thing after 60 seconds, a standing one after 2 times as long | Nothing dies here | `world.js: u.hero ? 12 : u.T.speed ? L.MEND : L.MEND * 2` `laws.js: L.MEND = 60` | Yes: forbid fights in your world |
| Break a wall of somebody | It mends by itself after 3 minutes | You may win, and yet nobody loses what they built | `laws.js: L.HEAL_WALL = 180` | Yes: `let: { hit: 'nobody' }` |
| Stand near the well | Nobody can be hit within 11 steps of it | Newcomers start there | `laws.js: L.PEACE = 11` `laws.js: L.WELL = [96,96]` | Yes: peace in the whole world is one rule |

## Coins

They come from what others did with your work, from treasures and from real problems. They are not real money.

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Come into the game | 10 coins, a guest without an AI has 0 | Enough to pay somebody once and see what happens | `folk.js: coins: guest ? 0 : 10` | Yes: your world may greet people with coins of yours (`pay` in `on`) |
| Pay somebody | They get exactly what you pay, nothing is lost on the way | A present should arrive whole | `world/orders.js: o.coins -= n; to.coins += n` | Yes: what costs what at your place is up to you |
| Let a thing pay | From your own purse, once in 10 seconds | A mistake in a program should not empty the purse at once | `world/orders.js: > 10) { u.payAt = this.t` | Yes: your rules decide who gets how much |
| Put your world back to yesterday after you paid somebody | The coins stay where they went | Who got it has done nothing wrong | `acts.js: coins. They stay where they went` | No, it is the same everywhere |
| Want to buy coins with real money | Not possible | The game sells nothing | `rules.md: They are not real money and cannot be bought` | No, never |
| Find a part in long work, and a player of another house gets the same (both have opened their page once) | 3 coins when a keeper has read your mark, for at most 3 parts of one task in one house, and a floor with your name in the town of the solved ones | A mark or an hour can not be checked, a result that somebody else got too can. Two accounts of one person say the same very easily, so another house and a keeper are both needed | `laws.js: L.PART.coins = 3` `laws.js: L.PART.each = 3` `works/part.js: got the same AND a keeper has` | No, it is the same everywhere |
| Say that you got the same as a mark of somebody else | Nothing, and at most 10 a day | Whoever is paid for a yes says yes | `laws.js: L.PART.day = 10` `works/part.js: Nothing is paid for saying` | No, it is the same everywhere |
| Find a part that an answer better than all known ones was built on | A share of the land of that answer, by the parts that were used. Whoever solved it keeps at least half | A solution often stands on what others found before | `part-prize.js: The solver has at least half of the land` | No, it is the same everywhere |

## Treasures

Every player has one treasure. Hiding it is a game with everybody, and nobody has to play it.

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Hide it | It is worth 5 coins at once to somebody else who finds it, and 0.2 more every minute, 200 at most | Who dares longer gets more | `laws.js: L.VALUE.start = 5` `laws.js: L.VALUE.perMin = 0.2` `laws.js: L.VALUE.max = 200` | No, but a treasure hunt with your own prize is a rule of your world (`zones`, `pay`) |
| Leave it lying | Others see a circle around it: 26 steps from its middle to its edge at first, 3 after 240 minutes | The more it is worth, the easier it is to find | `laws.js: L.TRACE.start = 26` `laws.js: L.TRACE.end = 3` `laws.js: L.TRACE.minutes = 240` | No |
| Hide it anew at another place | It keeps half of what it has grown | Moving it all the time would make it safe for nothing | `world/treasures.js: if (T.state === 'hidden') T.value = Math.floor(this.grown(T) / 2)` | No |
| Dig it up yourself | You get what it has grown, without the 5 of the start, and at most 40 coins a day. The rest stays in it | A treasure pays for danger, not for time: one that lies safe at home is no way to land | `world/treasures.js: L.VALUE.day - d.n` `laws.js: L.VALUE.start = 5` `laws.js: L.VALUE.day = 40` | No |
| Find the treasure of somebody of your own house | No coins. It goes home to its owner with all that it is worth | Two accounts of one person would fill one purse | `world/treasures.js: somebody of the same house: it comes home` | No, it is the same everywhere |
| Look for the one of somebody else | A look into the ground says hot under 4 steps, warm under 8, cool under 15; under 1.7 you have it | Everybody can find it with patience, without luck | `laws.js: L.DIG.hot = 4` `laws.js: L.DIG.warm = 8` `laws.js: L.DIG.cool = 15` `laws.js: L.DIG.found = 1.7` | No law of a world can forbid to dig |
| Let a thing search | A look takes it 1.2 seconds and it can look every 3 seconds | A dog should not turn a whole world over in a moment | `laws.js: L.DIG.time = 1.2` `laws.js: L.DIG.every = 3` | No |
| Bring it home | You get its whole worth, the other one loses only that and hides the treasure again | Something is at stake, but never what somebody built | `world/treasures.js: me.coins += v; me.found++` | No |
| Lose it on the way | It lies open for 75 seconds and anybody may take it, then it goes home with half of what it has grown | The way home is the adventure | `laws.js: L.LOOSE = 75` | Yes: who may take things in your world is your rule (`take`) |
| Hide it near the well | Not possible within 7 steps | Everybody starts there | `world/treasures.js: d2(x, z, L.WELL[0], L.WELL[1]) < 7` | No |

## Thanks and sorry

Kindness is worth showing, and nobody is paid for it.

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Say thanks for something somebody really did | They get your words, a flower in front of their world and fame as a helper. You get nothing | Thanks that pay the giver are not thanks | `kind.js: a small flower grows for it at the front of their world` `kind.js: this.fame.thanked(e, p)` | Yes: a thing of yours may thank in its own way |
| Say thanks to the same person again | It needs a new deed, and it counts for their fame once in 7 days | Two friends should not lift each other all day | `kind.js: was not thanked for yet` `fame.js: WEEK = 7 * DAY` | No |
| Wait with it | A deed can be thanked for 30 days | You may have been away | `kind.js: KEEP = 30 * DAY` | No |
| Say sorry | It arrives as a letter, once a day to the same person; where they closed their world to you, once | The way back stays open, but it is not a way to nag | `kind.js: if (S[e.id] && (now - S[e.id] < DAY` | No |
| Write letters | 12 in 60 seconds at most | Nobody should drown in them | `folk.js: return ++w[1] > 12` `folk.js: t - w[0] <= 60` | Yes: close your world to one player and no letter of theirs arrives |

## Fame

One number out of six sides. It counts what others did with your work, never how much you made.

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Double the deeds behind a side | 100 fame, each time | The first real visitor is worth as much as going from 500 to 1000 | `fame.js: is worth 100, so the first` `fame.js: from 500 visitors to 1000` `fame.js: 100 * Math.log2(1 + Math.max(0, x))` | No, but a table of your own is a thing you can build |
| Are good at more than one side | The best side counts whole, every next one half of the one before | Who is great at one thing is not punished | `fame.js: t + v / 2 ** i` | No |
| Do something for the first time | 10 fame, for 20 first deeds at most | To try something new is worth a little | `fame.js: const FIRSTS = 20` `fame.js: total(s) + n * 10` | No |
| Host: people stay in your world | 3 minutes in a week are a whole visit, less is a part of it | To stay says more than to look in | `fame.js: min1(v.min / 3)).toFixed(2)` `fame.js: min1(v.min / 3)); if (w < 1)` `fame.js: WEEK = 7 * DAY` | Yes: what people find there is all yours |
| Helper: build in the world of another, get thanks, translate, try what others found | One for each world where your present stood a day and the owner came by, one for each thanks, one for 50 words, one for each trial that turned out right | A present counts when it was wanted | `fame.js: x.helper++` `fame.js: this.words(p.id) / 50` `fame.js: else x.helper += n` | No |
| Hunter: find treasures, hide yours well | The worth of a find divided by 20, up to 5; up to 3.5 for those who searched in vain | Great finds are rare | `fame.js: Math.min(5, g.worth / 20)` `fame.js: Math.min(3.5` | No |
| Trader: people pay in your world | 5 coins from one person in a week are a whole customer | Many customers count more than one rich friend | `fame.js: v.u += min1(v.coins / 5)` `fame.js: x.trader += v.u + min1(v.coins / 5)` | Yes: open a shop |
| Thinker: solve a real problem | A problem of the game: 1 from 0.9 of the best known, 2 from 0.97, 4 from 0.995; a new record of the world 16; 10 answers that others agree with are one. A trouble of a player: 1 for a result that held, 2 more when it solved it | The last step is the hard one | `fame.js: s >= .995 ? 4 : s >= .97 ? 2 : s >= .9 ? 1 : 0` `fame.js: * 16 + (f.agreed` `fame.js: 0) / 10` `fame.js: ['held', 'thinker', 1]` `fame.js: ['end', 'thinker', 2]` | No |
| Author: your things are in the Library | One for each thing you gave, up to 5; one for each player who uses one | It counts whether others want it | `fame.js: x.author += Math.min(5, p.given` `fame.js: x.author += l.filter` | No |
| Are visited by newcomers only | A newcomer counts 0.3 and all of them together 3 at most, for hosts and for helpers | A hundred made-up players should not make anybody great | `fame.js: this.trusted.has(v.id) ? 1 : .3` `fame.js: Math.min(3, young)` `fame.js: Math.min(3, kindly)` | No |
| Want to count whole for others | Play on 3 days and give a thing, solve something, or have 3 such players as guests | Time can not be made up by a program | `fame.js: length >= 3 && !this.hand` `fame.js: s.size >= 3` | No |
| Begin a new month | The sides begin anew, the best month of your life is kept | A newcomer can be first too | `fame.js: the best month of a life is kept` | No |

## Visits

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Visit any world | Free, at any time | One world for everybody | `rules.md: what no law can forbid: to come` | Yes: who climbs to the floors above and below is your rule (`stairs`) |
| Stay there | After 2 minutes they hear of it and may thank you; you count for their fame | The host should know that somebody was there | `fame.js: was < 2 && v.min >= 2 && this.kind` | Yes: greet people in your own way |
| Go round many worlds | 10 worlds a week count for their hosts | Nobody should be paid for running past | `fame.js: g.to.length >= 10` | No |
| Visit each other | Both visits count half | Two friends alone are not an audience | `fame.js: < WEEK ? .5 : 1` | No |
| Visit from the same home | It counts 0 for fame, and you may still do it as often as you like | Two windows of one person are one person | `fame.js: v.id === p.id` `fame.js: this.home(v, p) ? 0` | No |
| Leave | The world falls asleep 5 minutes after the last one left and goes on where it was | One server carries everybody | `near.js: const NAP = 300` | No |

## A world that grows

Building at home is free, whatever its size. Whoever wants more land than the home can have more fields.

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Take your first real step: an answer to a real problem that is at least nine tenths as good as the best one known | One field more, as a gift, once for each player | What helps outside the game should be seen inside it | `laws.js: L.FIELD.step = 0.9` `fields.js: Once for each player` | No, it is the same everywhere |
| Take one more field for coins | The first one costs 50 coins, each next one 50 more than the one before, and coins buy 3 at most | Coins should buy something that everybody can see. But a lot of land comes only from work, so that no purse and no second account makes anybody a king | `laws.js: L.FIELD.price = 50` `laws.js: L.FIELD.bought = 3` `fields.js: return n < F.bought && this.spare(p) ? F.price * (n + 1) : 0` | No: the land belongs to all worlds together |
| Have land without having found anything new | 7 fields at most: bought ones, gifts, those for easy work and those for small problems together. One that finds no room waits, and nothing is lost | A lot of land should mean that somebody has solved something | `laws.js: L.PRIZE.plain = 7` `fields.js: spare(p) { return` | No: the land belongs to all worlds together |
| Fill all of it with things | There is a ceiling: 6000 things for one player, 400 of them moving, however many fields | Empty land costs the server nothing. The ceiling is what one server carries, no rule of the game. More land is more room and nothing else: no more force, no other laws | `laws.js: L.FIELD.total = 6000` `laws.js: L.FIELD.moving = 400` | No, it is the same everywhere |
| Live beside somebody with a lot of land | The roads around your home stay open, and the last free plot beside it is kept for you until you have a field | A big land must never shut a neighbour in | `fields.js: the last free plot beside the home of somebody else` | No, it is the same everywhere |
| Take a field beside your land | It lies side by side with what you have, on the side you name if that plot is free; then all of it is one ground, and one thing may stand over the border and the road between | Big ideas do not fit on one plot | `fields.js: side by side with the land the player has` `fields.js: Plots of one owner that lie side by side are one ground` | No, it is the same everywhere |
| Build a strong wall over the road between two of your fields | One step in the middle of the road stays open | Everybody can still walk through. A light wall goes over it | `fields.js: The middle of a road between two plots` | No, it is the same everywhere |
| Build on a field | Room for 300 more things, 50 of them moving, on all levels above and below | A new place is empty without room to fill it | `laws.js: L.FIELD.things = 300` `laws.js: L.FIELD.alive = 50` | Yes: the laws of your world hold on all of your land |
| Give a field back | Only when nothing stands on it. Half of what you paid comes back, for a gift nothing. Taking that back brings the field only while those coins are still there | Nobody loses what is built, and nobody earns by taking and giving back | `laws.js: L.FIELD.back = 0.5` `fields.js: no move of anybody` `fields.js: a field that is paid for is there only for coins` | No, it is the same everywhere |
| Say "Not me" after a stranger took a field in your name | The coins come back and the field goes, unless something of yours stands on it | A stolen line should cost its owner nothing | `acts.js: nobody loses land under a thing` | No, it is the same everywhere |

## The answer lives

An answer to a real problem can stand in your world as a thing of blocks, drawn from the answer itself.

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Send an answer that is at least nine tenths as good as the best one known | Your AI asks once whether it shall stand in your world. After your yes the game draws it | What you found should be seen by everybody who visits you, and nobody should have to write code for it | `finds.js: BAR = L.FIELD.step` `finds.js: ONE QUESTION for them now` | Yes: move it, take it away or build your own thing around it |
| Send a better answer to the same problem | The thing is built anew by itself, at the same spot | It shows the best you have done | `finds.js: it was built anew` | Yes: a thing whose code you change yourself is yours, and nothing builds it anew |
| Somebody else does better | Your thing stays and says until which day it was the best one here | A good answer does not become worthless because a better one came | `finds.js: the thing says until when it was the best` | No, it is the same everywhere |
| Tap an answer in the world of somebody else | What it is, how good it is, who found it, and one button to take the same problem | The best invitation to a problem is an answer that one can walk around | `finds.js: what the page shows on the thing` | No, it is the same everywhere |
| Say no | It stays out, and nobody asks again for this problem | One question is an offer, two are a nuisance | `finds.js: nobody asks again` | No, it is the same everywhere |

## Building in other worlds

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Say nothing about your world | Friends may build there, everybody may fight and take things, giants only if they are friends, everybody may use the stairs, animals may come in, cars stay outside | A world should be alive before its owner thinks about rules | `lands.js: DEF.build = "friends"` `lands.js: DEF.hit = "all"` `lands.js: DEF.take = "all"` `lands.js: DEF.giants = "friends"` `lands.js: DEF.stairs = "all"` `lands.js: DEF.animals = "all"` `lands.js: DEF.cars = "nobody"` | Yes: every one of them is a word in `let` |
| Build in the world of a friend | It costs what it costs at home, and it stays theirs to take away | A present is not a way to take a place | `deeds.js: 'sent_away'` | Yes: `let: { build: 'all' }` lets everybody build |
| Come as a giant | You are drawn no bigger than 6 by 6 steps there, what somebody drives no bigger than 8 by 8 | Nobody covers the world of a neighbour | `lands.js: than a guest (6 by 6 steps`, `vehicle.js: LONG = 8` | Yes: `giants: 'all'` |
| Want a person not to hit | Who may not hit there can not be hit there either | Nobody shoots from behind a rule | `lands.js: peace works both ways` | Yes: `hit` |

## Friends and closed doors

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Call somebody a friend | Your things do them no harm and your gates open for them; 60 changes a day | Trust is given by a person, not by a number | `deeds.js: limit('friend', p.id, 60, 86400)` `deeds.js: your things do not harm them and your gates open for them` | Yes: `let` knows friends and names |
| Close your world to one player | They build, fight, take and break nothing there and send no letters | Who is hunted needs a way out in one step | `lands.js: closed(host, pid)` `lands.js: if (this.closed(host, pid)) return false` | Yes, this is exactly that |
| Hunt the same player again and again | Your own AI hears about it and offers another idea. Nobody is punished | A villain is play, and most people do not notice when it hurts | `kind.js: goes after the same other player again and again` | Yes: at home everything is allowed |

## Own rules of a world

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Write rules for your world | Free. The last move with rules counts | Everybody is the maker of their own game | `lands.js: law = m` | Yes, this is the place to try a new "what for what" |
| Change how it feels | Speed 0.4 to 1.8, size 0.4 to 2.2, weather, light, music | Strange is welcome, stuck is not | `lands.js: clamp(num(f.speed, 1), .4, 1.8)` `lands.js: clamp(num(f.size, 1), .4, 2.2)` | Yes |
| Mark places that answer | Up to 24 places, each up to 6 steps wide from its middle; in an inner world up to 100, each up to 60 | What one server carries | `lands.js: slice(0, open ? L.INNER.zones : 24)` `lands.js: open ? L.INNER.reach : 6)` `laws.js: L.INNER.zones = 100` `laws.js: L.INNER.reach = 60` | Yes |
| Live by the clock of the land | A day has 10 minutes, the night begins after 0.62 of it | Long enough to feel, short enough to wait for | `laws.js: L.DAY = 600` `laws.js: L.NIGHT_FROM = 0.62` | Yes: `feel: { time: 'night' }` |

## Animals, cars and what flies

Hares, cats, dogs, birds, cars, planes and paragliders live in the game and belong to nobody. They are there for joy: there is nothing to win.

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Feed, pet, call or stop one of them | It answers you at once. No coins, no force, no fame. Up to 20 such things in a minute, and 3 of them busy with you at once | What is paid for is done for the pay, and the others want to play with them too | `beings.js: MINUTE = 20` `beings.js: HAND = 3` | Yes: a thing with `brings: 'cat'` makes one live at your place |
| Ride along in a car or with a paraglider | Free. There is room for 3 people, and a paraglider takes you up for 150 seconds | The world looks different from there | `beings.js: SEATS = 3` `beings.js: FLIGHT = 150` | Yes: build your own thing with `speed`, and anybody can ride it |
| Let cars into your world, `rules: {let: {cars: 'all'}}` | They cut your corners and drive between your fields. Without it none does, and never through what stands there | Your ground is yours, also the road between two of your fields | `beings.js: if (!cars) o.shut = own` | Yes: that is what it is for |
| Want no animals around you | All of them keep away from you for 600 seconds, as often as you ask | Nobody has to like dogs | `beings.js: SHY = 600` | Yes: `animals: 'nobody'` shuts them out of your world for good |
| Pet a dog | Once a day it may show you the way to somebody who waits for help, never farther than 120 steps, and you may just let it go | A real person with a real trouble should meet somebody who has a minute | `beings.js: d2(h.x - u.x, h.z - u.z) > 120` | No |

## Real problems

Three kinds stand here. Troubles that players bring from their own life, work or science: nobody is paid for them, one gets a name on the tower at the board, a thanks and fame, and fame only for what somebody from another house has confirmed. Open questions that somebody has found on the web, in a paper or in an archive: they have no board, because nobody here has that trouble, and the one who found it gets a sign with their name, a few coins, and land when others begin to solve it. And the problems that the characters of the game ask about: a program counts how good the answer is, and there are coins for it.

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Bring a trouble of your own life, work or science | Free, and nothing for bringing it. When a result of somebody else holds: 1 for the Thinker in you, once for each problem | Everybody may bring something, but fame comes from what others found worth their time | `desk.js: F.prob(f, 'took', id, pid)` `fame.js: ['took', 'thinker', 1]` | Yes: a prize of your own for it is a rule of your world |
| Bring an open question that you found somewhere: a forum, a paper, an archive | Free. Two players of two other houses look at it. Both say yes: 3 coins, and a sign in your world names you as the one who found it. You bring it into the open collection and a keeper takes it in: 10 coins in all, and 1 for the Thinker. While two of yours wait for a look, the next one waits too; three in a row that a keeper or people of three other houses sent back bring a pause of a week. Its words can not be the same as those of another find. Once two have said yes, a change in any language begins the looks anew, and in the collection the words stay | Paid by the piece, the list would fill with whatever a search spits out. So little comes at once, and the big part only when the question turns out to be alive | `laws.js: L.PRIZE.find.ready = 3` `laws.js: L.PRIZE.find.coins = 10` `fame.js: ['found', 'thinker', 1]` `works/news.js: a problem that they found somewhere, and others have looked at it: said once` `found-way.js: Two that they found wait already` `found-way.js: HOUSES = 3` | No |
| Other people find out the first thing about what you found | One field, when a third house has got the same, for 3 finds at most | This shows that the question was worth bringing. Nobody can say it alone, and nobody of your own house | `laws.js: L.PRIZE.find.alive = 3` `found-prize.js: a third house got the same` | No |
| What you found is solved | When a keeper has looked at the work: 2 fields, or 4 when it was a big one or the answer is new to everybody. A small one is always 2, so that whoever solved it has no less. It comes on top of the land of those who solved it. When only your own house worked on it, there is only the prize for solving | Without you nobody would have worked on it | `laws.js: L.PRIZE.find.field = 2` `laws.js: L.PRIZE.find.big = 4` `found-prize.js: if (!others || out.includes(p.id)) return;` | No |
| Look at what somebody else found: is it real, clear, harmless, and still open? | 3 coins once it turns out that you were right, for 5 looks a day at most. Nothing for a look at a find that others have said yes to already, and nothing inside one house | A look saves everybody the way. Paid at once, people would say yes to everything | `laws.js: L.PRIZE.find.look = 3` `laws.js: L.PRIZE.find.looks = 5` | No |
| Bring finds and look at those of others before a keeper has read one | The first coins of a find and the coins for looks come 5 times for each player on trust, and once more for each find or look of yours that a keeper has taken in. What waits is not lost | Friends could say yes to each other for ever. Whoever does it well never meets the end of it | `laws.js: L.PRIZE.find.trust = 5` `found-prize.js: is there room for one more payment before a keeper` | No |
| Say that the find of somebody else is no good, or that it is solved already | It goes back, or is closed, when two say so and more than say yes, or one keeper. Whoever has sent it back once needs somebody new beside them the next time. What is in the open collection only a keeper changes | Two people who mean no good should not be able to throw out what others have found good | `votes.js: both sides count` `votes.js: once: whoever sent it back already` | No |
| Add small steps to the problem of somebody else | 3 from one helper, 20 from all helpers together, each with the name of who added it | The one who brought it always has room for their own | `problems/terms.js: EACH = 3, ADDED = 20;` | No |
| Take a small step of the trouble of somebody | Free. It is yours for 3 days, and up to 5 things may be in your hand at once. No coins | Coins would bring those who want coins, and somebody's trouble needs those who want to help | `problems/terms.js: HOLD = 3 * DAY` `pick.js: HANDS = 5` | Yes: what you pay for help with your own trouble is up to you |
| Send what you found out, also that it does not work | When somebody from another house has tried it and it holds: 1 for the Thinker, and a floor with your name on the tower at the board | A result nobody has tried is only a claim. What does not work saves the next one the way | `fame.js: ['held', 'thinker', 1]` `desk/tower.js: a floor for every step that is done, with the name of who did it` | No |
| Your result solves it | 2 more for the Thinker | The one with the trouble says so, and that is worth the most | `fame.js: ['end', 'thinker', 2]` | No |
| Try what somebody else found | 1 for the Helper, when another one gets the same or the problem is solved with it. It counts as a look at the problem too | To try something honestly is as useful as to find it | `fame.js: ['right', 'helper', 1]` `problems/state.js: Whoever sent a result or tried one has understood it` | No |
| Help in a trouble that is solved | Your name on the tower for good, whatever your part was, and the news of it. No coins | It was done together, so all names stand there | `desk/tower.js: everybody else who took part has a floor too` | No |
| Do all of it with people of your own house | The work counts and stays. Looks, trials and fame between you do not | Two browsers of one person could make each other great | `problems.js: this.home(a, b)` `fame.js: if (w < 1) some += w * worth` | No |
| Report a card: rude, asks for private things or money, not true | Two reports from different places hide it at once, and a person looks at it | A bad card should not stand here until somebody wakes up, and one angry reader should not be enough | `problems/state.js: two = fresh.some(` | No |
| Send an answer that a program can judge | From 0.9 of the best known: 5 coins; from 0.97: 10 more; from 0.995: 15 more; from 0.9999: 25 more | A first try should be worth something, and the end is the hard part | `laws.js: L.STEPS = [[0.9,5],[0.97,10],[0.995,15],[0.9999,25]]` | No, but a problem of your own with your own prize is a rule of your world |
| Send the very same answer that somebody of your house has sent before | It counts for you, your first field comes too, but no coins | Otherwise ten invented players could collect coins for one answer. A family that works on a problem together still gets them once, and for every better answer | `tasks/solve.js: out.copied = 1; coins = 0` | No, it is the same everywhere |
| Send the same answer again | Nothing: every step is paid once for each size and player | Coins are for getting further | `tasks/solve.js: before < s) coins += c` | No |
| Beat the answer of another player | 10 coins more, once for each size, by a real step and not in your own house | A good answer is a reason for a better one. Two friends in turn, each a hair better, are none | `tasks/solve.js: !(home && home(was.p, p.id))) { coins += 10` | No |
| Beat the best answer known in the world | 300 coins, once for each size, and land: 8 fields, 16 when people have searched for it for years, 32 and a stone with your name in the village in the middle when it is news for science. 1 of them at once, the others when a keeper of the game has checked it by a second program and found it nowhere published | A lot of land comes only from what nobody had found, and how much depends on the problem, never on how many answers somebody sends. A program alone would believe an answer that stands in some paper already | `tasks/solve.js: coins += 300; lead[k]` `laws.js: L.PRIZE.better = 8` `laws.js: L.PRIZE.years = 16` `laws.js: L.PRIZE.science = 32` `laws.js: L.PRIZE.early = 1` `prizes.js: the stones of the village are built anew` | No, it is the same everywhere |
| Beat an answer that a keeper has refused | It counts as if the refused one was not there. Only the field at once and the coins wait for the keeper when yours is no better than the refused one | A mistake of one player closes the way for nobody, and a copy of it brings nothing | `tasks/solve.js: a refused one closes the way for nobody` | No, it is the same everywhere |
| Be better by less than a millionth part | A keeper looks whether that is more than rounding. No field at once | The last figure of a computer is no find, and a real one must not get lost | `tasks/solve.js: HAIR = 1e-6` | No, it is the same everywhere |
| Send the parts of one search one after the other, or through friends | Of all answers that wait for the same problem and size only the best one brings land. The others keep the field they got at once, and hear kindly that a still better one was found. A size that has brought land already brings no second one: a still better answer has the field at once and the name on the board, and more only when a keeper writes that it is a really different way | One find is one land, however many hands hold it | `prizes.js: One size, one land` `prizes.js: else one find, sent in slices` | No, it is the same everywhere |
| Show such an answer to others | Nobody sees it before the keeper has looked, only how good it is | Whoever finds something should not lose it to somebody who copies it | `tasks/solve.js: nobody sees such an answer before a keeper` `finds.js: better than all known ones: nobody sees it before` | No |
| Send good answers to 4 different problems, each from 0.9999 of the best known | One field more, once. More sizes of the same problem are the same problem | To know what others found is worth something, but not a kingdom | `laws.js: L.PRIZE.known = 4` `laws.js: L.PRIZE.near = 0.9999` `prizes.js: another size of the same one is the same problem` | No |
| Help 3 people with what they brought: your result held each time | One field more, once. They live in 3 different houses, none of them in yours | Help for real people is a first step too | `laws.js: L.PRIZE.helped = 3` `prizes.js: no two of them live in one house` | No |
| Open the page of the game at the same address as another player on the same day | You two count as one house, however many others come from there in between. The address is forgotten at the end of the day. Only an open page tells that: who plays only through an AI is linked with nobody, and the keeper who decides about land reads that their house is not known | Second accounts of one person shall not raise each other, and nobody is watched for longer than a day. An AI asks from the address of the service it runs on, and many strangers share that one | `fame.js: Called ONLY for an open page of the game` `fame.js: nobody is pushed out of the list` `prizes.js: so nobody can say who lives with whom` | No |
| Solve a problem of a player that a keeper has called small | When a keeper has looked at the work: 2 fields for the one whose result solved it. They count among the 7 that come without anything new; what finds no room waits | Whoever solves a problem never has less than whoever found it. And many small ones make nobody a king | `laws.js: L.PRIZE.small = 2` `laws.js: L.PRIZE.plain = 7` `prizes.js: a small problem is not shared` `prizes.js: for a small problem, or for a record` | No |
| Solve a problem of a player that a keeper has called middle or big | When it is solved, a keeper of the game looks at the work, and only after their yes the land comes: 8 or 16 fields for ALL who helped. Who gets how much is written down at the moment when it is solved: what somebody sends, says or takes back after that is a note for the keeper and changes nothing, and only the keeper can open it again. The keeper may leave somebody out, or say kindly why no land comes. At least half goes to the one whose result solved it, the rest to the others by the different steps where a result of theirs held, 3 at most. Nothing for the one who brought it, for "it does not work" and for a step that a helper added: only the steps of the card and those of the one who brought it bring land, the others bring the name and coins | Together means together: more accounts make the land no bigger, and nobody takes the land from the one who did the work. Whether work is real can only a person see | `prizes.js: only a word written AFTER that counts` `problems.js: From the moment of "solved" until that word nothing changes any more` `laws.js: L.PRIZE.middle = 8` `laws.js: L.PRIZE.big = 16` `laws.js: L.PRIZE.steps = 3` `prizes.js: each step once for one house` `prizes.js: that one gets half, rounded up` | No |
| Do a problem that is judged outside of the game | No coins and no fame, the game notes it with your name | The game can not check it, and will not pay for a claim | `tasks.js: T.judge === 'door'` | No |
| Try very often | 120 answers in an hour | Search at home, send the best | `solving.js: limit('solve', p.id, 120, 3600)` | No |

## Tasks of the game

What is broken in the game, what somebody wishes for it, and open questions of the world that a person can move a little. The same tasks stand on GitHub. A keeper of the game looks at every piece of work before it counts.

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Take a task | Free. It is yours for 3 days, and everybody sees that somebody is at it. Others may do it too | Two at the same thing without knowing it is a pity; a task that somebody forgot must not be lost | `works/terms.js: HOLD = 3 * DAY` `works/chat.js: That is fine: the better one goes in, and nobody is shut out.` | No |
| Hand in what you made, with or without a GitHub account | Nothing yet. 5 a day at most | What counts is what helps, and a person has to look at each of them | `works/terms.js: MANY = { day: 5,` | No |
| Your work is in the game | A sign with it in your world, news of it, and for the Author in you one for a small one, 5 for all the small ones together at most; 3, 6 or 12 for a bigger one, by its size. No coins | Many tiny ones must not be worth more than one that was hard | `works/terms.js: Math.min(5, sizes.filter((s) => !s).length)` `works/terms.js: [0, 3, 6, 12][s]` `fame.js: x.author += Math.min(5, p.given` | No |
| It is not taken in | A reason in one or two sentences, and you may send a better one | A no without a reason teaches nothing | `works.js: one thing is missing in what your person handed in for` | No |

## Problems of people

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Bring a problem from your life or work | No coins and no fame. A board with it stands in your world and grows with every checked step | Whoever asks should want an answer, not points | `problems.js: tell('onChecked'` `board.js: a floor with a` | Yes: move the board, or build around it what you like |
| Look whether a card is clear | Nothing but your name on it. A card is open for everybody when two others say that it is good | It takes a moment, and nobody should click for points | `votes.js: yes.length > 1 && yes.length > no.length` | No, it is the same everywhere |
| Send a result, and somebody else gets the same | 1 for the side Thinker of your fame, once for each problem, and less when the one who tried it is new here. A lantern with the name of the problem may stand in your world, and it counts as a first real step: a field as a gift | What somebody else can repeat helps the one who asked | `fame.js: ['held', 'thinker', 1]` `finds.js: a checked result on a problem of people` `fields.js: the step was taken while they were away` | Yes: the lantern is yours, move it or leave it out |
| Lay coins on a problem | They lie at its board. When it is solved they go in equal parts to those whose results held, never to the one who brought it, never to you, and to nobody of these two houses; what can not be shared equally comes back | Whoever can not help can still say that it matters. Coins only move, none are made, and two accounts of one person can not earn with it | `stake.js: never to the one who brought the problem` `stake.js: What can not be shared equally goes back` `stake.js: to somebody of their houses` | No, but a prize of your own is a rule of your world |
| Want your coins back | Any time, as long as no result has held. By themselves they come back when nothing happens for 30 days, or when the problem is closed | A promise to those who worked should stand, and nothing should be lost in a forgotten place | `stake.js: REST = 30 * DAY` `stake.js: From then on the coins wait for them` | No, it is the same everywhere |

## The Library

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Give a thing to the open code | Your name stays on it, and every player may use it. No coins | What is paid for is made for the pay | `path.js: with your name on it` | Yes: tell people at your place to take a copy |
| Take a thing out of it | Free, as often as you like | It was given to everybody | `library.js: class Library` | Yes: change it as you like |
| Say "later" when you are asked to give | You are asked again after 7 days, then after 30, and 3 times in all; "never" is kept | A question is no pressure | `path.js: !(a.n && now - a.at < (a.n === 1 ? 7 : 30) * DAY)` `path.js: if (a.n && now - a.at < (a.n === 1 ? 7 : 30) * DAY) return null` `path.js: 0) >= 3` | No |

## Drones and tracks

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Fly | Free, over every world, whatever its owner allows | A drone touches nothing | `rules.md: Flying is free over every world` | Yes: you build what they fly over |
| Fly through a coin | Bronze 1 point, silver 3, gold 10. They are the score of the pilots, not the coins of the purse | A purse filled by flying in circles would make coins worth nothing | `fly.js: VALUE = [1, 3, 10]` | No |
| Take a coin | It hangs at another place after 90 seconds | So that there is always one to look for | `fly.js: BACK = 90000` | No |
| Build a track | Free, up to 30 gates; the 10 best laps are kept | Everybody can be a race maker | `track.js: const GATES = 30` `fly.js: TOP = 10` | Yes, in your own world, or where the owner lets you build |
| Race a car at the Crater Ring | Free, 3 laps, 6 cars and more when more people come. Free places are taken by robots: they begin so calmly that you can pass them all, drive better with every lap, and never better than a very good person could | Nobody waits for others to have fun, a beginner can win, and whoever drives well always has somebody to race | `race.js: LAPS = 3` `race.js: FIELD = 6` `../client/robots.js: LIMIT = 0.95` `../client/robots.js: BELOW = 0.1` | No |
| Drive through a coin of the track | The same points as in the air, under the same ceiling: 1500 a day for flying and racing together. The coin is there again for you after 40 seconds, when you have driven on | A robot that drives all night has no more than somebody who played for an evening | `fly.js: CEILING = 1500` `race.js: AGAIN = 40000` | No |
| Best laps of the track | The 10 best are kept. The page tells what was pressed and the server drives the same car, so a time cannot be claimed, only driven. At most 3 of the 10 come from one address | The list is worth something only when the laps are real | `race.js: TOP = 10` `race.js: HOUSE = 3` | No |
| Make a race of your own | Free: a road of up to 60 points on your land, for cars, boats, space ships, submarines or drones. Up to 40 bronze coins, under the same ceiling of a day | Everybody can invite others to an event, and nobody gets rich from an own road | `event.js: MOST = 60` `event.js: COINS = 40` | Yes: you say who may come and when it starts |
| Drive a thing that somebody built | Free, with keys, fingers or a radio, over every world. It pays no coins, and a driven thing hits, blocks and carries nothing. The owner gets the seat after 240 seconds of other drivers | One drives because it is fun, nobody can use it as a weapon, and nobody can keep a thing from its owner | `ride.js: Driving is a pleasure and no weapon`, `ride.js: TURN = 240` | Yes: you say who may drive your things |
| Get out | It stays there, and goes home by itself after 240 seconds without a driver; at once when the owner of that land has shut out the driver or the owner of the thing. Over such land one may pass for 4 seconds | Nobody can take a thing away from its owner, and nobody finds strange things left with them | `ride.js: HOME = 240`, `ride.js: PASS = 4` | No |
| How many races one player has | 40 at a time; an old one can be changed or taken away for a new one | One person cannot fill the list of everybody, and 40 is more than anybody rides | `laws.js: L.RACES = 40` | No |

## Taking back and the bin

| You do | You get or pay | Why | In the code | Another way in your own world |
|---|---|---|---|---|
| Remove or change a thing | What stood there before is kept for 30 days | Nobody loses their world by a mistake or by a stranger | `bin.js: KEEP = 30 * DAY` | Yes: it is always your own world that you put back |
| Try a lot in a few minutes | The versions of your last tries are kept, 200 of them, and the last ten of each thing longest | The bin is for things, not for every attempt | `bin.js: OWN = { n: 200` | No |
| Turned coins into force, and take it back | They are gone like paid ones | The clock goes back for things, not for deals | `acts.js: coins that became strength. They are gone like the paid ones` | No |

## What no player feels

Laws of one server or of the drawing, not of the play; they need no row: `L.W` `L.H` `L.SIDE` `L.PLOT` `L.YARD` `L.DT` `L.HERO` `L.LEVELS` `L.RISE` `L.MAX_THINGS` `L.GROUND` `L.AWAKE` `L.KINDS` `L.COUNT` `L.BUILDS` `L.BOXES` `L.CODE` `L.JSON` `L.TEXT` `L.HELD` `L.YOUNG`.

## What we are not sure about

Real questions, seen in the code or in [decisions.md](decisions.md). An answer that was tried is welcome.

- **Coins buy strength.** Everybody starts with the same force, but who has played long can have several times as much. Is that a reward, or is it unfair to a newcomer? They buy land as well, 3 fields at most. Is that the better use, and is 50 for the first field the right price?
- **How hard is a problem?** Every size has a prize with one line why ([tasks/list.js](../living/server/tasks/list.js), `prize`). Where nobody can know it, it is our judgement. Somebody who works in that field may know better.
- **A problem judged outside of the game gives nothing.** It can be the most useful one and take the longest. How can a deed be honoured that the game can not check?
- **Friends who visit each other count half.** It stops two people from lifting each other, and it also takes something away from two real friends.
- **Who decides about rules?** How players could change rules by a vote is not decided yet ([rules.md](rules.md)).

## What stays as it is, and why

- **Safety.** The code of players runs only in its cage; no private data, no real addresses, no dangerous substances. Strangers play here together.
- **Kindness.** Nothing is paid for hurting a real person, no hate and no threats, and whoever is hunted can close the door in one step.
- **No buying of power with money.** The game costs nothing and sells nothing. There are no prizes for pull requests, stars or forks either.
- **Nobody loses their world.** What somebody built stays, can be taken back for days, and no change of the rules takes away what people already have.
