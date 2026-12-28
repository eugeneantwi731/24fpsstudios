// Words for finding an emoji in the chat's emoji panel. Flags are found by their country's name.
(function () {
  var WORDS = '😀 grin smile happy|😃 smile happy joy|😄 smile happy laugh eyes|😁 grin beam teeth|😆 laugh haha|😅 sweat laugh phew nervous|🤣 rofl laugh rolling lol|😂 laugh cry tears joy lol haha|🙂 smile slight|🙃 upside down|😉 wink|😊 blush smile shy happy|😇 angel halo innocent|🥰 love hearts adore|😍 love heart eyes|🤩 star struck wow excited|😘 kiss blow love|😗 kiss|😚 kiss blush|😙 kiss smile|🥲 happy tear|😋 yum tasty delicious tongue|😛 tongue|😜 wink tongue crazy|🤪 crazy silly zany|😝 tongue silly|🤑 money rich|🤗 hug|🤭 oops giggle|🤫 shush quiet secret|🤔 think hmm|🤐 zip mouth secret|🤨 raised eyebrow suspicious|😐 neutral meh|😑 expressionless blank|😶 silent no mouth|😏 smirk|😒 unamused annoyed|🙄 eye roll|😬 grimace awkward|🤥 lie liar|😌 relieved calm|😔 sad pensive|😪 sleepy|🤤 drool|😴 sleep tired zzz|😷 mask sick|🤒 sick fever ill|🤕 hurt injured|🤢 nausea sick|🤮 vomit sick|🤧 sneeze cold|🥵 hot heat|🥶 cold freezing|🥴 dizzy woozy drunk|😵 dizzy|🤯 mind blown shock|🤠 cowboy|🥳 party celebrate birthday|😎 cool sunglasses|🤓 nerd geek glasses|🧐 monocle inspect|😕 confused|😟 worried|🙁 frown sad|☹️ frown sad|😮 wow surprised open mouth|😯 surprised|😲 shocked astonished|😳 flushed embarrassed|🥺 please beg puppy eyes|😦 frown|😧 anguish|😨 fear scared|😰 anxious sweat|😥 sad relieved|😢 cry sad tear|😭 cry sob tears sad|😱 scream shock fear|😖 confounded|😣 persevere|😞 disappointed sad|😓 sweat|😩 weary tired|😫 tired|🥱 yawn bored tired|😤 huff triumph angry|😡 angry mad rage|😠 angry mad|🤬 swear curse angry|😈 devil evil|👿 devil angry|💀 skull dead|☠️ skull crossbones danger|💩 poop|🤡 clown|👹 ogre|👻 ghost|👽 alien|🤖 robot|😺 cat smile|🙈 see no evil monkey shy|🙉 hear no evil monkey|🙊 speak no evil monkey|' +
    '👋 wave hi hello bye|🤚 raised back hand|✋ hand stop high five|🖖 vulcan|👌 ok okay perfect|🤌 pinched italian|🤏 small little pinch|✌️ peace victory|🤞 fingers crossed luck|🤟 love you|🤘 rock horns|🤙 call me shaka|👈 point left|👉 point right|👆 point up|👇 point down|☝️ one up|👍 thumbs up yes like good approve|👎 thumbs down no dislike bad|✊ fist|👊 punch fist bump|👏 clap applause bravo well done|🙌 raise hands praise hooray|👐 open hands|🤲 palms|🤝 handshake deal agree|🙏 pray thanks please thank you|✍️ write|💅 nails polish|🤳 selfie|💪 muscle strong flex|🧠 brain smart|👀 eyes look see|👁️ eye|👄 mouth lips|👅 tongue|💋 kiss lips|👶 baby|🧒 child|👦 boy|👧 girl|👨 man|👩 woman|🧑 person|👴 old man|👵 old woman|🙋 raise hand me|🤦 facepalm|🤷 shrug dunno|🙅 no gesture|🙆 ok gesture|💁 information|🙇 bow sorry|🚶 walk|🏃 run|💃 dance dancer|🕺 dance man|👯 dancers|🧎 kneel|👑 crown king queen|🎓 graduation cap school|🧢 cap|👓 glasses|🕶️ sunglasses|👗 dress|👕 shirt|👖 jeans|👟 shoe sneaker|👠 heel shoe|👜 bag handbag|🎒 backpack|💍 ring|💎 gem diamond|' +
    '❤️ heart love red|🧡 heart orange love|💛 heart yellow love|💚 heart green love|💙 heart blue love|💜 heart purple love|🖤 heart black love|🤍 heart white love|🤎 heart brown love|💔 broken heart|❣️ heart exclamation|💕 hearts love|💞 hearts revolving|💓 heart beating|💗 heart growing|💖 sparkle heart|💘 cupid arrow heart|💝 heart gift|💯 hundred perfect score|💢 anger|💥 boom bang collision|💫 dizzy star|💦 sweat water drops|💨 dash fast wind|💬 speech chat message|💭 thought|💤 sleep zzz|✨ sparkles shine magic|⭐ star|🌟 glowing star|⚡ lightning bolt electric|🔥 fire lit hot flame|🌈 rainbow|☀️ sun sunny|🌙 moon night|☁️ cloud|🌧️ rain|⛈️ storm|❄️ snow cold|☔ umbrella rain|💧 drop water|🌊 wave sea ocean|🌍 earth world africa|' +
    '🐶 dog puppy|🐱 cat kitten|🐭 mouse|🐰 rabbit bunny|🦊 fox|🐻 bear|🐼 panda|🐯 tiger|🦁 lion|🐮 cow|🐷 pig|🐸 frog|🐵 monkey|🐔 chicken|🐧 penguin|🐦 bird|🦅 eagle|🦉 owl|🐝 bee|🦋 butterfly|🐢 turtle|🐍 snake|🐙 octopus|🐟 fish|🐬 dolphin|🐳 whale|🦈 shark|🐘 elephant|🦒 giraffe|🐐 goat greatest|🌸 blossom flower|🌹 rose flower|🌻 sunflower|🌺 hibiscus flower|🌷 tulip|💐 bouquet flowers|🌳 tree|🌴 palm tree|🌱 seedling plant grow|🍀 clover luck|🍁 leaf autumn|' +
    '🍎 apple|🍌 banana|🍉 watermelon|🍇 grapes|🍓 strawberry|🍍 pineapple|🥭 mango|🥑 avocado|🌶️ pepper chilli|🌽 corn maize|🍞 bread|🧀 cheese|🍗 chicken meat leg|🍔 burger hamburger|🍟 fries chips|🍕 pizza|🌭 hot dog|🌮 taco|🥗 salad|🍝 pasta spaghetti|🍜 noodles ramen|🍲 stew soup|🍛 curry rice|🍚 rice|🍣 sushi|🍦 ice cream|🍩 donut doughnut|🍪 cookie biscuit|🎂 birthday cake|🍰 cake slice|🍫 chocolate|🍬 candy sweet|🍿 popcorn movie|☕ coffee tea|🍵 tea|🥤 drink soda|🧃 juice|🍺 beer|🍻 beers cheers|🥂 cheers toast champagne|🍷 wine|🍹 cocktail|🍽️ plate dinner food eat|' +
    '⚽ football soccer ball|🏀 basketball|🏈 american football|⚾ baseball|🎾 tennis|🏐 volleyball|🏓 table tennis|🥊 boxing|🏆 trophy win winner award|🥇 gold first medal|🥈 silver second|🥉 bronze third|🏅 medal|🎯 target goal bullseye|🎮 game controller|🎲 dice|♟️ chess|🧩 puzzle|🎨 art paint palette|🎭 theatre drama acting|🎤 microphone sing mic|🎧 headphones music|🎼 music score|🎵 music note|🎶 music notes song|🎹 piano keyboard|🥁 drum|🎸 guitar|🎺 trumpet|🎻 violin|🎬 clapper film movie action|🎥 movie camera film video|📽️ projector film|🎞️ film frames|📷 camera photo|📸 camera flash photo|📹 video camera|📺 tv television|🎙️ studio mic podcast|🎚️ slider mix|🎛️ knobs controls|💡 idea light bulb|🔦 torch flashlight|🕯️ candle|🎉 party celebrate tada congrats|🎊 confetti celebrate|🎈 balloon party|🎁 gift present|🎀 ribbon bow|🪄 magic wand|' +
    '🚗 car|🚕 taxi|🚌 bus|🚑 ambulance|🚒 fire engine|🚓 police car|🏍️ motorbike|🚲 bike bicycle|✈️ plane flight travel|🚀 rocket launch|🚁 helicopter|🚢 ship boat|🏠 home house|🏢 office building|🏫 school|🏥 hospital|⛪ church|🕌 mosque|🏖️ beach holiday|⛰️ mountain|🗺️ map|📍 pin location place|' +
    '⌚ watch time|📱 phone mobile|💻 laptop computer|🖥️ desktop computer|⌨️ keyboard|🖨️ printer|💾 save disk|📀 disc dvd|🔋 battery|🔌 plug power|📞 phone call|📧 email mail|📩 message envelope|📝 note memo write|📄 page document|📁 folder|📅 calendar date|📆 calendar|📌 pushpin pin|📎 paperclip attach|✂️ scissors cut|🖊️ pen|✏️ pencil|📚 books study|📖 book read|🔍 search magnify find|🔒 lock locked|🔓 unlock|🔑 key|🔨 hammer|🛠️ tools fix|⚙️ gear settings|💰 money bag|💵 cash money dollar|💳 card payment|📈 chart up growth|📉 chart down|📊 chart bar|🔔 bell notification|🔕 bell off mute|📢 announcement loudspeaker|📣 megaphone|⏰ alarm clock time|⏳ hourglass waiting|🗑️ bin trash delete|💊 pill medicine|🩹 plaster bandage|' +
    '✅ check done yes tick|☑️ tick box|✔️ tick check|❌ cross no wrong x|❎ cross box|⚠️ warning caution|🚫 forbidden no banned|⛔ no entry stop|❓ question|❗ exclamation important|‼️ double exclamation|➕ plus add|➖ minus|🔴 red circle|🟢 green circle|🟡 yellow circle|🔵 blue circle|⚫ black circle|⚪ white circle|▶️ play|⏸️ pause|⏹️ stop|🔁 repeat loop|🆗 ok|🆕 new|🆒 cool|🆘 sos help|♻️ recycle|🏁 finish flag|🚩 red flag|🎌 flags|🏳️ white flag|🏴 black flag';

  var bare = function (s) { return s.replace(/\uFE0F/g, ''); };
  var words = {}, order = {};
  WORDS.split('|').forEach(function (entry, i) {
    var parts = entry.split(' '), key = bare(parts.shift());
    words[key] = parts;
    order[key] = i;
  });

  var places = null;
  // A flag is two letters of its country's code.
  function country(emoji) {
    var points = Array.from(emoji).map(function (c) { return c.codePointAt(0) - 0x1F1E6; });
    if (points.length !== 2 || points.some(function (p) { return p < 0 || p > 25; })) return [];
    var code = String.fromCharCode(65 + points[0], 65 + points[1]);
    try {
      places = places || new Intl.DisplayNames(['en'], { type: 'region' });
      return ['flag', code.toLowerCase()].concat((places.of(code) || '').toLowerCase().split(/[^a-zà-ÿ]+/));
    } catch (e) {
      return ['flag', code.toLowerCase()];
    }
  }

  // Those of the list whose words start with everything typed, the commonest first.
  window.emojiFind = function (list, query) {
    var wanted = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!wanted.length) return [];
    var seen = {};
    return list.filter(function (emoji) {
      if (seen[emoji]) return false;
      seen[emoji] = true;
      var has = words[bare(emoji)] || country(emoji);
      return wanted.every(function (w) { return has.some(function (h) { return h.indexOf(w) === 0; }); });
    }).sort(function (a, b) {
      var x = order[bare(a)], y = order[bare(b)];
      return (x === undefined ? 1e6 : x) - (y === undefined ? 1e6 : y);
    });
  };
})();
