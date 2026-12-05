// The Fantastical Logic Grid Christmas Puzzle Book: 40 brand-new Christmas
// stories, written for this book only. Each one is a custom world (the same
// shape as engine/src/classroom.js checkCustom): the engine writes the clues
// from these categories and checks that each puzzle has exactly one answer.
//
//   tier   - difficulty (easy, medium, hard, expert)
//   art    - which illustration heads the story page (see art.mjs)
//   size   - [categories including the cast, items]
//
// pos/neg are followed by the item: pos "baked the" + "Gingersnaps".
// Ordered lists (order: earlier/lower/...) are written smallest first.

const S = (tier, art, size, def) => ({ tier, art, size, def });
const cat = (name, pos, neg, items, extra = {}) => ({ name, pos, neg, items, ...extra });

export const STORIES = [
  // ------------------------------------------------------------------ EASY
  S('easy', 'cookies', [3, 4], {
    theme: 'Cookie swap', title: 'The Holly Lane Cookie Swap',
    story: 'Every year on the first snowy Saturday of December, the neighbors on Holly Lane carry their best cookies to Mrs. Pennyworth\'s front porch. Each baker brings one kind of cookie, packed in a tin of a different color, and everyone goes home with a little of everything.\n\nThis year Mrs. Pennyworth wrote the labels in a hurry, and the tins got mixed up on the porch steps.',
    ending: 'Once the tins were sorted, Mrs. Pennyworth poured cocoa for everyone and declared it the best swap Holly Lane had ever had.',
    cast: { one: 'baker', many: 'bakers' }, names: ['Abby', 'Dominic', 'Lena', 'Owen', 'Priya'],
    categories: [
      cat('Cookie', 'baked the', 'did not bake the', ['Gingersnaps', 'Jam Thumbprints', 'Snickerdoodles', 'Sugar Stars', 'Pecan Balls']),
      cat('Tin', 'brought the', 'did not bring the', ['Blue Tin', 'Gold Tin', 'Green Tin', 'Red Tin', 'Silver Tin']),
    ],
  }),
  S('easy', 'stockings', [3, 4], {
    theme: 'Christmas stockings', title: 'Four Stockings on the Mantel',
    story: 'On Christmas morning the Larkin children raced downstairs to find their stockings bulging on the mantel. Each stocking had a different knitted pattern, and tucked in the toe of each one was a small toy.\n\nGrandpa Larkin, who had filled the stockings himself, wanted to see whether the children could remember whose stocking was whose.',
    ending: 'Grandpa laughed and admitted he had mixed up two of the toes himself, but nobody minded one bit.',
    cast: { one: 'child', many: 'children' }, names: ['Maggie', 'Theo', 'Rosie', 'Felix', 'June'],
    categories: [
      cat('Stocking', 'has the', 'does not have the', ['Candy Cane Stocking', 'Moose Stocking', 'Plaid Stocking', 'Snowflake Stocking', 'Star Stocking']),
      cat('Toy', 'found the', 'did not find the', ['Bouncy Ball', 'Harmonica', 'Kaleidoscope', 'Toy Car', 'Wind-Up Penguin']),
    ],
  }),
  S('easy', 'snowman', [3, 4], {
    theme: 'Snowman contest', title: 'The Frosty Field Snowman Contest',
    story: 'After the biggest snowfall in years, Pinecrest Park held a snowman contest on the frozen soccer field. Every builder had one hour, a pile of snow and a bag of odds and ends from home.\n\nThe judges were delighted, but the wind blew their notes across the field, and now they need help remembering which snowman wore which hat and nose.',
    ending: 'The judges gave every snowman a ribbon, and the snow stayed cold enough for them to stand guard until New Year\'s Day.',
    cast: { one: 'builder', many: 'builders' }, names: ['Calvin', 'Nora', 'Sami', 'Wren', 'Hugo'],
    categories: [
      cat('Hat', 'gave their snowman the', 'did not give their snowman the', ['Bowler Hat', 'Earmuffs', 'Straw Hat', 'Top Hat', 'Wool Cap']),
      cat('Nose', 'used a', 'did not use a', ['Button Nose', 'Carrot Nose', 'Pinecone Nose', 'Radish Nose', 'Twig Nose']),
    ],
  }),
  S('easy', 'sweater', [3, 4], {
    theme: 'Ugly sweater party', title: 'The Office Ugly Sweater Party',
    story: 'The staff at Brightwater Printing take their holiday party very seriously, especially the ugly sweater parade. This year four coworkers from four different departments strutted down the hallway in the loudest sweaters anyone had ever seen.\n\nThe office manager snapped a blurry photo, and now nobody can agree on who wore what.',
    ending: 'The photo went straight onto the break room fridge, where it will stay until next December.',
    cast: { one: 'coworker', many: 'coworkers' }, names: ['Gloria', 'Marcus', 'Ines', 'Walt', 'Dana'],
    categories: [
      cat('Sweater', 'wore the', 'did not wear the', ['Blinking Tree', 'Dancing Moose', 'Pom-Pom Snowman', 'Sequin Star', 'Tinsel Fringe']),
      cat('Department', 'works in', 'does not work in', ['Billing', 'Design', 'Mailroom', 'Sales', 'Shipping']),
    ],
  }),
  S('easy', 'gingerbread', [3, 4], {
    theme: 'Gingerbread houses', title: 'The Gingerbread Table',
    story: 'Aunt Bea covered her dining table with newspaper and set out walls of gingerbread, bowls of icing and every candy in the pantry. Each of her nieces and nephews built one gingerbread building and decorated its roof with a different candy.\n\nWhen the icing dried, the buildings were lined up on the windowsill for everyone to admire.',
    ending: 'Aunt Bea took a picture of every building before the first one was nibbled, which happened about ten minutes later.',
    cast: { one: 'builder', many: 'builders' }, names: ['Lucy', 'Mateo', 'Hazel', 'Ollie', 'Ruby'],
    categories: [
      cat('Building', 'built the', 'did not build the', ['Barn', 'Castle', 'Chapel', 'Lighthouse', 'Log Cabin']),
      cat('Roof candy', 'covered the roof with', 'did not cover the roof with', ['Gumdrops', 'Licorice', 'Peppermints', 'Pretzels', 'Sprinkles']),
    ],
  }),
  S('easy', 'letters', [3, 4], {
    theme: 'Letters to the North Pole', title: 'Letters to the North Pole',
    story: 'At the Maplewood post office there is a bright red mailbox that only takes one kind of mail: letters to the North Pole. Every December the postmaster, Mr. Dooley, makes sure each one gets a reply.\n\nThis morning four letters arrived, each with one big wish and a different sticker sealing the envelope. Mr. Dooley needs to match them up before he writes back.',
    ending: 'Mr. Dooley wrote four replies in his very best handwriting and signed each one with a jingle-bell stamp.',
    cast: { one: 'writer', many: 'writers' }, names: ['Ava', 'Jonah', 'Keiko', 'Benny', 'Clara'],
    categories: [
      cat('Wish', 'wished for a', 'did not wish for a', ['Chemistry Set', 'Drum Kit', 'Puppy Bed', 'Red Sled', 'Telescope']),
      cat('Sticker', 'sealed it with the', 'did not seal it with the', ['Penguin Sticker', 'Reindeer Sticker', 'Snowflake Sticker', 'Star Sticker', 'Tree Sticker']),
    ],
  }),
  S('easy', 'carolers', [3, 4], {
    theme: 'Caroling', title: 'Carolers on Juniper Street',
    story: 'The Juniper Street carolers meet under the lamppost at dusk, wrapped in scarves and holding song sheets. Each singer leads one carol, and each one brings a little instrument to keep the tune lively.\n\nMrs. Alvarez at number twelve listened from her porch and wants to know who led which song.',
    ending: 'Mrs. Alvarez sent the carolers home with a plate of warm churros and asked them to come back next year.',
    cast: { one: 'caroler', many: 'carolers' }, names: ['Grace', 'Isaiah', 'Molly', 'Rafael', 'Tess'],
    categories: [
      cat('Carol', 'led', 'did not lead', ['Deck the Halls', 'Jingle Bells', 'O Christmas Tree', 'Silent Night', 'The First Noel']),
      cat('Instrument', 'played the', 'did not play the', ['Hand Bells', 'Harmonica', 'Tambourine', 'Triangle', 'Ukulele']),
    ],
  }),
  S('easy', 'tree', [3, 4], {
    theme: 'Christmas tree farm', title: 'Choosing Trees at Evergreen Acres',
    story: 'Evergreen Acres opened its gates the day after Thanksgiving, and the first shoppers arrived with saws and hot thermoses. Each shopper picked a different kind of tree and tied it to the top of a different vehicle.\n\nFarmer Huxley keeps a list of every tree that leaves the farm, but the snow smudged his notebook.',
    ending: 'Farmer Huxley waved each car down the lane and planted five new seedlings for every tree that went home.',
    cast: { one: 'shopper', many: 'shoppers' }, names: ['Bridget', 'Elliot', 'Fatima', 'Gus', 'Harriet'],
    categories: [
      cat('Tree', 'chose the', 'did not choose the', ['Balsam Fir', 'Blue Spruce', 'Douglas Fir', 'Fraser Fir', 'Scotch Pine']),
      cat('Vehicle', 'drove the', 'did not drive the', ['Hatchback', 'Minivan', 'Pickup Truck', 'Station Wagon', 'Jeep']),
    ],
  }),
  S('easy', 'pajamas', [3, 4], {
    theme: 'Christmas pajamas', title: 'Pancakes in Pajamas',
    story: 'At the Okafor house, Christmas breakfast is eaten in brand-new pajamas, and every cousin gets to choose their own favorite breakfast. The kitchen was full of steam and laughter by seven o\'clock.\n\nUncle Femi was flipping, stirring and pouring so fast that he lost track of who asked for what.',
    ending: 'Uncle Femi finally sat down with the last pancake and declared himself the official breakfast champion.',
    cast: { one: 'cousin', many: 'cousins' }, names: ['Ada', 'Chidi', 'Lola', 'Kemi', 'Tobi'],
    categories: [
      cat('Pajamas', 'wore the', 'did not wear the', ['Gingerbread Pajamas', 'Penguin Pajamas', 'Plaid Pajamas', 'Polar Bear Pajamas', 'Reindeer Pajamas']),
      cat('Breakfast', 'ate the', 'did not eat the', ['Cinnamon Rolls', 'French Toast', 'Pancakes', 'Scrambled Eggs', 'Waffles']),
    ],
  }),
  S('easy', 'mittens', [3, 4], {
    theme: 'Lost mittens', title: 'The Lost and Found Mittens',
    story: 'By the end of the Willow Creek Elementary winter concert, the lost and found box was overflowing with mittens. Four students came looking for their own pair, and each one had lost them somewhere different in the school.\n\nThe janitor, Mr. Pike, has the mittens laid out on a table and would like to send each pair home with the right owner.',
    ending: 'Mr. Pike tied every pair together with yarn so they would not get lost again, at least not until spring.',
    cast: { one: 'student', many: 'students' }, names: ['Daisy', 'Ezra', 'Iris', 'Leo', 'Pippa'],
    categories: [
      cat('Mittens', 'lost the', 'did not lose the', ['Fox Mittens', 'Green Mittens', 'Rainbow Mittens', 'Striped Mittens', 'Fuzzy Mittens']),
      cat('Place', 'left them in the', 'did not leave them in the', ['Cafeteria', 'Gym', 'Library', 'Music Room', 'Front Office']),
    ],
  }),

  // ---------------------------------------------------------------- MEDIUM
  S('medium', 'advent', [4, 4], {
    theme: 'Advent calendar', title: 'The Advent Calendar Mix-Up',
    story: 'The Whitfield siblings share one wooden advent calendar with little doors and a treat hidden behind each one. By mid-December each sibling has a favorite door, a favorite treat and a favorite wrapper color, and they argue about it every night.\n\nTheir mother finally wrote down who opened what, then spilled cocoa on half the page.',
    ending: 'Mom bought a second calendar the next morning, and peace returned to the Whitfield house.',
    cast: { one: 'sibling', many: 'siblings' }, names: ['Annie', 'Caleb', 'Elsie', 'Jasper', 'Mae'],
    categories: [
      cat('Treat', 'found the', 'did not find the', ['Caramel', 'Chocolate Bell', 'Gummy Star', 'Peppermint', 'Toffee']),
      cat('Wrapper', 'unwrapped the', 'did not unwrap the', ['Blue Foil', 'Gold Foil', 'Green Foil', 'Red Foil', 'Silver Foil']),
      cat('Door', 'opened', 'did not open', ['Door 3', 'Door 8', 'Door 12', 'Door 17', 'Door 21'], { order: 'lower', less: 'opened a lower door number than', more: 'opened a higher door number than' }),
    ],
  }),
  S('medium', 'pageant', [4, 4], {
    theme: 'Christmas pageant', title: 'The Saint Luke\'s Christmas Pageant',
    story: 'The children of Saint Luke\'s put on a Christmas pageant every year, and every costume is homemade. This year Mrs. Kowalski asked each child to come to rehearsal at a different time so she could fit their costumes one by one.\n\nHer clipboard fell into the punch bowl, so she is counting on you to sort out the cast list.',
    ending: 'On the big night, nobody forgot a line, and the donkey got the loudest cheer of all.',
    cast: { one: 'child', many: 'children' }, names: ['Bella', 'Danny', 'Gemma', 'Micah', 'Sofia'],
    categories: [
      cat('Role', 'played the', 'did not play the', ['Angel', 'Donkey', 'Innkeeper', 'Shepherd', 'Star']),
      cat('Costume', 'wore a costume made from', 'did not wear a costume made from', ['Bedsheets', 'Burlap', 'Cardboard', 'Felt', 'Tinsel']),
      cat('Rehearsal', 'came to rehearsal at', 'did not come to rehearsal at', ['3:00', '3:30', '4:00', '4:30', '5:00'], { order: 'earlier', less: 'came to rehearsal earlier than', more: 'came to rehearsal later than' }),
    ],
  }),
  S('medium', 'train', [4, 4], {
    theme: 'Holiday train', title: 'The Snowcap Holiday Express',
    story: 'Once a year the old steam train at Snowcap Junction is decked out with garlands and lanterns for the Holiday Express. Passengers ride through the snowy hills, sip something warm and step off at the little village stops along the line.\n\nThe conductor punched every ticket, but the holes in her log book are hard to read.',
    ending: 'The train whistled three times as it pulled away, which, everyone agreed, meant Merry Christmas in steam-engine language.',
    cast: { one: 'passenger', many: 'passengers' }, names: ['Agnes', 'Byron', 'Cora', 'Desmond', 'Eloise'],
    categories: [
      cat('Car', 'rode in the', 'did not ride in the', ['Caboose', 'Dining Car', 'Observation Car', 'Parlor Car', 'Sleeper Car']),
      cat('Drink', 'ordered the', 'did not order the', ['Eggnog', 'Hot Cider', 'Hot Cocoa', 'Peppermint Tea', 'Spiced Coffee']),
      cat('Stop', 'got off at', 'did not get off at', ['Pine Ridge', 'Frost Hollow', 'Evergreen', 'Silver Lake', 'North Bend'], { order: 'earlier', less: 'got off before', more: 'got off after' }),
    ],
  }),
  S('medium', 'workshop', [4, 4], {
    theme: 'Toy workshop', title: 'The Night Shift at the Toy Workshop',
    story: 'Deep in the busiest workshop at the North Pole, the elves work in shifts so the hammers never stop. Each elf on tonight\'s crew built one kind of toy, painted it one bright color and clocked in at a different hour.\n\nThe head elf, Tinsel McGee, needs a tidy report before the sleigh is loaded.',
    ending: 'Tinsel McGee stamped the report with a gold star, and every toy was in its sack by sunrise.',
    cast: { one: 'elf', many: 'elves' }, names: ['Buttons', 'Juniper', 'Nutmeg', 'Sprocket', 'Twinkle'],
    categories: [
      cat('Toy', 'built the', 'did not build the', ['Jack-in-the-Box', 'Rocking Horse', 'Spinning Top', 'Toy Soldier', 'Yo-Yo']),
      cat('Paint', 'painted it', 'did not paint it', ['Cherry Red', 'Forest Green', 'Lemon Yellow', 'Sky Blue', 'Snow White']),
      cat('Shift', 'clocked in at', 'did not clock in at', ['6 pm', '7 pm', '8 pm', '9 pm', '10 pm'], { order: 'earlier', less: 'clocked in earlier than', more: 'clocked in later than' }),
    ],
  }),
  S('medium', 'recipes', [4, 4], {
    theme: 'Grandma\'s recipe box', title: 'Grandma Ruth\'s Recipe Box',
    story: 'When Grandma Ruth handed down her famous recipe box, her grandchildren each picked one holiday recipe to make for Christmas Eve. Every card was written in a different ink, and every one was dated in Grandma\'s careful handwriting.\n\nGrandma wants to know who chose which card, and she remembers exactly when she wrote each one.',
    ending: 'Grandma Ruth tasted every dish, smiled and said they were almost as good as hers, which is the highest praise she gives.',
    cast: { one: 'grandchild', many: 'grandchildren' }, names: ['Abigail', 'Corey', 'Delia', 'Graham', 'Nell'],
    categories: [
      cat('Recipe', 'made the', 'did not make the', ['Eggnog', 'Fudge', 'Pecan Pie', 'Peppermint Bark', 'Sugar Cookies']),
      cat('Ink', 'read a card in', 'did not read a card in', ['Black Ink', 'Blue Ink', 'Green Ink', 'Purple Ink', 'Red Ink']),
      cat('Year', 'picked the card from', 'did not pick the card from', ['1958', '1966', '1974', '1983', '1991'], { order: 'earlier', less: 'picked an older card than', more: 'picked a newer card than' }),
    ],
  }),
  S('medium', 'lights', [4, 4], {
    theme: 'Light display', title: 'The Brightest House on Birch Court',
    story: 'Birch Court holds a friendly contest every December to see who can put on the merriest light display. Each house picks one centerpiece, one main light color and as many bulbs as the fuse box can handle.\n\nThe neighborhood newsletter wants to print the results, but the reporter wrote everything on a fogged-up car window.',
    ending: 'The power company sent Birch Court a polite letter in January, and every house framed it.',
    cast: { one: 'neighbor', many: 'neighbors' }, names: ['Albert', 'Celeste', 'Doug', 'Fern', 'Vince'],
    categories: [
      cat('Centerpiece', 'built the', 'did not build the', ['Candy Cane Path', 'Glowing Reindeer', 'Light Tunnel', 'Giant Snowman', 'Rooftop Star']),
      cat('Color', 'chose', 'did not choose', ['Blue Lights', 'Multicolor Lights', 'Purple Lights', 'Red Lights', 'Warm White Lights']),
      cat('Bulbs', 'used', 'did not use', ['500 bulbs', '1,000 bulbs', '1,500 bulbs', '2,000 bulbs', '2,500 bulbs'], { order: 'lower', less: 'used fewer bulbs than', more: 'used more bulbs than' }),
    ],
  }),
  S('medium', 'skating', [4, 4], {
    theme: 'Ice skating', title: 'Laps on Mirror Pond',
    story: 'When Mirror Pond froze solid, the town strung lights over the ice and opened it for an evening skate. Friends came out to practice their best moves, each wearing laces of a different color.\n\nThe rink keeper counted every lap from her warming hut, and she wants to know who practiced which move.',
    ending: 'The friends finished the night with cocoa in the warming hut, their cheeks as red as their scarves.',
    cast: { one: 'skater', many: 'skaters' }, names: ['Audrey', 'Damon', 'Freya', 'Kai', 'Wynn'],
    categories: [
      cat('Move', 'practiced the', 'did not practice the', ['Bunny Hop', 'Crossover', 'Scratch Spin', 'Spiral', 'Waltz Jump']),
      cat('Laces', 'laced up with', 'did not lace up with', ['Glitter Laces', 'Green Laces', 'Red Laces', 'Striped Laces', 'White Laces']),
      cat('Laps', 'skated', 'did not skate', ['3 laps', '4 laps', '5 laps', '6 laps', '7 laps'], { order: 'lower', less: 'skated fewer laps than', more: 'skated more laps than' }),
    ],
  }),
  S('medium', 'wrapping', [4, 4], {
    theme: 'Wrapping party', title: 'The Great Wrapping Party',
    story: 'Three days before Christmas, a group of friends gathered at Paloma\'s apartment with scissors, tape and a mountain of unwrapped gifts. Each friend wrapped one special present for someone in their family, using a different paper and topping it with a different bow.\n\nWhen the gifts were stacked by the door, nobody could remember which was which.',
    ending: 'The friends wrote name tags at last, and every gift found its way under the right tree.',
    cast: { one: 'friend', many: 'friends' }, names: ['Paloma', 'Reggie', 'Sienna', 'Tomas', 'Vera'],
    categories: [
      cat('Paper', 'used the', 'did not use the', ['Brown Kraft Paper', 'Plaid Paper', 'Polka Dot Paper', 'Snowflake Paper', 'Striped Paper']),
      cat('Bow', 'topped it with the', 'did not top it with the', ['Gold Bow', 'Green Bow', 'Red Bow', 'Silver Bow', 'Velvet Bow']),
      cat('Gift for', 'wrapped a gift for', 'did not wrap a gift for', ['Aunt', 'Brother', 'Dad', 'Grandpa', 'Mom']),
    ],
  }),
  S('medium', 'candy', [4, 4], {
    theme: 'Candy shop', title: 'The Candy Shop Window',
    story: 'Sweet Hollow Candy Company fills its front window with handmade treats every Christmas, and the whole town stops to look. This year each candy maker made one treat in one flavor, and set it on one of the window\'s shelves, numbered from the bottom up.\n\nThe shop owner wants a sign for each shelf, but first she needs the facts straight.',
    ending: 'The window drew such a crowd that the shop sold out by noon on Christmas Eve.',
    cast: { one: 'candy maker', many: 'candy makers' }, names: ['Beatrice', 'Cyrus', 'Delphine', 'Emmett', 'Hollis'],
    categories: [
      cat('Candy', 'made the', 'did not make the', ['Marzipan Mice', 'Ribbon Candy', 'Rock Candy', 'Saltwater Taffy', 'Sugarplums']),
      cat('Flavor', 'flavored it with', 'did not flavor it with', ['Cherry', 'Cinnamon', 'Lemon', 'Orange', 'Spearmint']),
      cat('Shelf', 'used', 'did not use', ['Shelf 1', 'Shelf 2', 'Shelf 3', 'Shelf 4', 'Shelf 5'], { order: 'lower', less: 'used a lower shelf than', more: 'used a higher shelf than' }),
    ],
  }),
  S('medium', 'cocoa', [4, 4], {
    theme: 'Cocoa stands', title: 'The Snow Day Cocoa Stands',
    story: 'When school was canceled for snow, the kids on Larkspur Road set up hot cocoa stands at the bottom of the sledding hill. Each stand had its own special topping and its own funny mug, and the sledders lined up all afternoon.\n\nAt the end of the day the kids counted their cups, but their tally sheets got soggy.',
    ending: 'The kids gave half of their earnings to the animal shelter and spent the other half on more marshmallows.',
    cast: { one: 'kid', many: 'kids' }, names: ['Archie', 'Becca', 'Dashiell', 'Effie', 'Marlon'],
    categories: [
      cat('Topping', 'topped cocoa with', 'did not top cocoa with', ['Caramel Drizzle', 'Cinnamon', 'Crushed Candy Cane', 'Marshmallows', 'Whipped Cream']),
      cat('Mug', 'served in the', 'did not serve in the', ['Moose Mugs', 'Owl Mugs', 'Penguin Mugs', 'Snowman Mugs', 'Fox Mugs']),
      cat('Cups', 'sold', 'did not sell', ['12 cups', '18 cups', '24 cups', '30 cups', '36 cups'], { order: 'lower', less: 'sold fewer cups than', more: 'sold more cups than' }),
    ],
  }),
  S('medium', 'secretsanta', [4, 4], {
    theme: 'Secret Santa', title: 'Secret Santa at the Firehouse',
    story: 'The crew at Engine Company 9 draws names for Secret Santa every year, with a firm spending limit and a firmer rule about bad jokes. On the last shift before Christmas, everyone handed over a wrapped gift.\n\nThe captain wants to make sure nobody broke the spending limit, so she is checking who gave what and how it was wrapped.',
    ending: 'The captain announced that everyone had followed the rules, then got caught unwrapping her own gift early.',
    cast: { one: 'firefighter', many: 'firefighters' }, names: ['Bianca', 'Curtis', 'Diego', 'Hannah', 'Lionel'],
    categories: [
      cat('Gift', 'gave the', 'did not give the', ['Coffee Mug', 'Desk Plant', 'Fuzzy Socks', 'Puzzle Book', 'Scented Candle']),
      cat('Wrapping', 'wrapped it in a', 'did not wrap it in a', ['Gift Bag', 'Hat Box', 'Mason Jar', 'Shoe Box', 'Tin Pail']),
      cat('Price', 'spent', 'did not spend', ['$8', '$10', '$12', '$15', '$20'], { order: 'lower', less: 'spent less than', more: 'spent more than' }),
    ],
  }),
  S('medium', 'sledding', [4, 4], {
    theme: 'Sledding hill', title: 'Race Day on Thunder Hill',
    story: 'Thunder Hill is the steepest sledding hill in the county, and the kids hold an unofficial race there every winter break. Each racer brings a different sled, picks a favorite run down the hill and wears a hat their friends will recognize from far away.\n\nThe parents watching from the bottom want to know who rode what.',
    ending: 'Everyone agreed it was a tie, mostly because nobody had remembered to bring a stopwatch.',
    cast: { one: 'racer', many: 'racers' }, names: ['Ansel', 'Brynn', 'Corbin', 'Lark', 'Rory'],
    categories: [
      cat('Sled', 'rode the', 'did not ride the', ['Foam Board', 'Saucer', 'Snow Tube', 'Toboggan', 'Wooden Sled']),
      cat('Run', 'raced down', 'did not race down', ['Big Dipper', 'Bunny Slope', 'Rocket Run', 'Snowy Bend', 'Zigzag']),
      cat('Hat', 'wore the', 'did not wear the', ['Bobble Hat', 'Bomber Hat', 'Elf Hat', 'Reindeer Hat', 'Santa Hat']),
    ],
  }),

  // ------------------------------------------------------------------ HARD
  S('hard', 'reindeer', [4, 5], {
    theme: 'Reindeer flight school', title: 'Reindeer Flight School',
    story: 'Before a young reindeer can join the team, they must pass Flight School on the frozen practice field behind the stables. Tonight five cadets took their final test. Each one practiced a different maneuver, wore a different harness bell and stayed aloft for a different length of time.\n\nThe flight instructor, an old reindeer named Captain Frostmane, has to file a report with the stable master.',
    ending: 'Every cadet passed, and Captain Frostmane let them each have an extra carrot.',
    cast: { one: 'cadet', many: 'cadets' }, names: ['Bramble', 'Clover', 'Juniper', 'Pepper', 'Thistle', 'Sprig'],
    categories: [
      cat('Maneuver', 'practiced the', 'did not practice the', ['Barrel Roll', 'Chimney Dive', 'Moon Glide', 'Night Landing', 'Snowstorm Turn']),
      cat('Bell', 'wore the', 'did not wear the', ['Brass Bell', 'Copper Bell', 'Gold Bell', 'Silver Bell', 'Tin Bell']),
      cat('Flight', 'flew for', 'did not fly for', ['10 minutes', '15 minutes', '20 minutes', '25 minutes', '30 minutes'], { order: 'shorter', less: 'flew for less time than', more: 'flew for longer than' }),
    ],
  }),
  S('hard', 'library', [4, 5], {
    theme: 'Library story hour', title: 'Story Hour at the Library',
    story: 'On the Saturday before Christmas, the Oakdale library held a special story hour by the fireplace. Five children each chose a different holiday picture book to read aloud, settled into a different cozy seat and sipped a different warm drink while the others listened.\n\nThe librarian, Ms. Abernathy, wants to put the books back on the right shelves and thank each reader by name.',
    ending: 'Ms. Abernathy gave each reader a bookmark with a snowflake on it and a library card of their very own.',
    cast: { one: 'reader', many: 'readers' }, names: ['Amara', 'Bastian', 'Coralie', 'Desmond', 'Opal', 'Quinn'],
    categories: [
      cat('Book', 'read', 'did not read', ['Mouse\'s Big Gift', 'Penguin Parade', 'Ten Little Elves', 'The Lantern Fox', 'The Snowy Owl']),
      cat('Seat', 'chose the', 'did not choose the', ['Beanbag', 'Bench', 'Rocking Chair', 'Rug', 'Window Seat']),
      cat('Drink', 'sipped', 'did not sip', ['Apple Cider', 'Hot Cocoa', 'Hot Milk', 'Lemon Tea', 'Mint Tea']),
    ],
  }),
  S('hard', 'market', [4, 5], {
    theme: 'Christmas market', title: 'The Lantern Square Christmas Market',
    story: 'Every weekend in December, wooden stalls fill Lantern Square, and the smell of roasted nuts drifts over the cobblestones. Five vendors share the north row this year. Each sells one kind of goods from a numbered stall under an awning of a different color, with stall 1 closest to the town gate.\n\nThe market manager needs to know who is where before the crowds arrive.',
    ending: 'By sunset the north row had sold out, and the vendors toasted a fine season with mugs of spiced cider.',
    cast: { one: 'vendor', many: 'vendors' }, names: ['Bertrand', 'Constance', 'Gideon', 'Magnolia', 'Percy', 'Winifred'],
    categories: [
      cat('Goods', 'sold', 'did not sell', ['Beeswax Candles', 'Glass Baubles', 'Knit Hats', 'Roasted Chestnuts', 'Wooden Ornaments']),
      cat('Awning', 'set up under the', 'did not set up under the', ['Blue Awning', 'Cream Awning', 'Green Awning', 'Red Awning', 'Striped Awning']),
      cat('Stall', 'had', 'did not have', ['Stall 1', 'Stall 2', 'Stall 3', 'Stall 4', 'Stall 5'], { order: 'lower', less: 'had a stall nearer the gate than', more: 'had a stall farther from the gate than' }),
    ],
  }),
  S('hard', 'inn', [4, 5], {
    theme: 'Snowed-in inn', title: 'Snowed In at the Hearthstone Inn',
    story: 'A blizzard closed the mountain pass on December 23rd, and five travelers found themselves stranded at the Hearthstone Inn. The innkeeper gave each guest a room named after a tree, and the travelers quickly became friends around the fire.\n\nThe innkeeper\'s guest book got wet when snow blew in the door, so he needs help remembering who checked in where, from where and when.',
    ending: 'The plows came through on Christmas morning, but all five travelers decided to stay one more night.',
    cast: { one: 'traveler', many: 'travelers' }, names: ['Augustine', 'Bettina', 'Clement', 'Dorothea', 'Fitz', 'Lavinia'],
    categories: [
      cat('Room', 'stayed in the', 'did not stay in the', ['Birch Room', 'Cedar Room', 'Holly Room', 'Ivy Room', 'Pine Room']),
      cat('Hometown', 'came from', 'did not come from', ['Albany', 'Boise', 'Duluth', 'Fargo', 'Toledo']),
      cat('Check-in', 'checked in at', 'did not check in at', ['1:00 pm', '2:00 pm', '3:00 pm', '4:00 pm', '5:00 pm'], { order: 'earlier', less: 'checked in earlier than', more: 'checked in later than' }),
    ],
  }),
  S('hard', 'choir', [4, 5], {
    theme: 'Choir solos', title: 'Solos at the Candlelight Concert',
    story: 'The Riverbend Community Choir closes every year with a candlelight concert, and five members are chosen for solos. Each soloist sings a different carol, sings a different voice part, and steps forward in a different spot in the program.\n\nThe choir director has to print the programs tonight, and her notes are a mess of arrows and crossed-out names.',
    ending: 'When the last candle was lit and the final note faded, the audience stood and sang one more carol together.',
    cast: { one: 'soloist', many: 'soloists' }, names: ['Ambrose', 'Cecily', 'Florian', 'Imogen', 'Lucius', 'Rosalind'],
    categories: [
      cat('Carol', 'sang', 'did not sing', ['Angels We Have Heard on High', 'Away in a Manger', 'Good King Wenceslas', 'O Holy Night', 'Joy to the World']),
      cat('Voice', 'sings', 'does not sing', ['Alto', 'Baritone', 'Bass', 'Soprano', 'Tenor']),
      cat('Turn', 'sang', 'did not sing', ['1st', '2nd', '3rd', '4th', '5th'], { order: 'earlier', less: 'sang before', more: 'sang after' }),
    ],
  }),
  S('hard', 'ornaments', [4, 5], {
    theme: 'Ornament workshop', title: 'The Ornament Workshop',
    story: 'The Cedar Hills community center held a free ornament workshop on a snowy Sunday afternoon. Five young crafters each made one handmade ornament, finished it with a different sparkly trim and proudly hung it on the big tree in the lobby.\n\nThe workshop leader is writing name tags for the ornaments and knows each crafter\'s age from the sign-up sheet.',
    ending: 'The ornaments stayed on the lobby tree all season, and each crafter took theirs home on Twelfth Night.',
    cast: { one: 'crafter', many: 'crafters' }, names: ['Bodhi', 'Celia', 'Dexter', 'Esme', 'Finnegan', 'Greta'],
    categories: [
      cat('Ornament', 'made the', 'did not make the', ['Felt Mouse', 'Glass Icicle', 'Paper Star', 'Pinecone Owl', 'Salt-Dough Heart']),
      cat('Trim', 'trimmed it with', 'did not trim it with', ['Gold Glitter', 'Red Ribbon', 'Sequins', 'Silver Thread', 'Tiny Bells']),
      cat('Age', 'is', 'is not', ['7 years old', '8 years old', '9 years old', '10 years old', '11 years old'], { order: 'lower', less: 'is younger than', more: 'is older than' }),
    ],
  }),
  S('hard', 'mailroom', [4, 5], {
    theme: 'North Pole mailroom', title: 'The North Pole Mailroom',
    story: 'In the week before Christmas, the North Pole mailroom is the busiest place in the world. Five elves sort letters from five different countries, each into a bin of a different color, racing to see who can sort the most before the bell rings.\n\nThe postmaster elf, Mistletoe Quill, needs the day\'s numbers for her big ledger.',
    ending: 'Mistletoe Quill closed the ledger with a satisfied snap and sent the whole team to the cocoa fountain.',
    cast: { one: 'elf', many: 'elves' }, names: ['Bixby', 'Clementine', 'Figgy', 'Holly', 'Pip', 'Tumble'],
    categories: [
      cat('Country', 'sorted letters from', 'did not sort letters from', ['Canada', 'Ireland', 'Japan', 'Kenya', 'Peru']),
      cat('Bin', 'filled the', 'did not fill the', ['Blue Bin', 'Green Bin', 'Orange Bin', 'Purple Bin', 'Red Bin']),
      cat('Letters', 'sorted', 'did not sort', ['40 letters', '55 letters', '70 letters', '85 letters', '100 letters'], { order: 'lower', less: 'sorted fewer letters than', more: 'sorted more letters than' }),
    ],
  }),
  S('hard', 'parade', [4, 5], {
    theme: 'Holiday parade', title: 'The Main Street Holiday Parade',
    story: 'The Main Street Holiday Parade is the biggest night of the year in Fairhaven. Five local clubs each built a float, and each float was led by a club captain. The floats rolled down Main Street one after another, with the 1st float at the very front of the parade.\n\nThe newspaper wants a photo caption for every float, so the editor is checking the facts.',
    ending: 'The parade ended at the town square, where the mayor lit the tree and the whole town cheered.',
    cast: { one: 'captain', many: 'captains' }, names: ['Barnaby', 'Cordelia', 'Eugenia', 'Lyle', 'Odessa', 'Silas'],
    categories: [
      cat('Float', 'built the', 'did not build the', ['Gingerbread Village', 'Giant Nutcracker', 'Penguin Iceberg', 'Snow Queen Castle', 'Toy Train']),
      cat('Club', 'leads the', 'does not lead the', ['Chess Club', 'Garden Club', 'Hiking Club', 'Robotics Team', 'Scout Troop']),
      cat('Position', 'rolled', 'did not roll', ['1st', '2nd', '3rd', '4th', '5th'], { order: 'earlier', less: 'rolled ahead of', more: 'rolled behind' }),
    ],
  }),
  S('hard', 'petphotos', [4, 5], {
    theme: 'Pet photo booth', title: 'The Holiday Pet Photo Booth',
    story: 'The Paws and Claws pet shop set up a holiday photo booth with a fake fireplace and a pile of fluffy pillows. Five pet owners brought five very different pets, each dressed in a festive costume, and each booked a different time slot.\n\nThe photographer is printing the cards now, and needs to make sure every picture goes to the right family.',
    ending: 'The parrot\'s picture was so good that the shop hung it in the window, and it is still there today.',
    cast: { one: 'owner', many: 'owners' }, names: ['Bernadette', 'Cass', 'Emery', 'Jolene', 'Rufus', 'Tamsin'],
    categories: [
      cat('Pet', 'brought a', 'did not bring a', ['Beagle', 'Ferret', 'Parrot', 'Rabbit', 'Tabby Cat']),
      cat('Costume', 'dressed the pet in the', 'did not dress the pet in the', ['Elf Hat', 'Reindeer Antlers', 'Santa Beard', 'Snowflake Cape', 'Tree Collar']),
      cat('Time', 'posed at', 'did not pose at', ['10:00 am', '10:30 am', '11:00 am', '11:30 am', '12:00 pm'], { order: 'earlier', less: 'posed earlier than', more: 'posed later than' }),
    ],
  }),
  S('hard', 'farmchores', [4, 5], {
    theme: 'Tree farm chores', title: 'Chores at Hollyberry Farm',
    story: 'On the busiest Saturday of the season, five teenagers worked at Hollyberry Christmas Tree Farm. Each one took charge of a different chore, wore gloves of a different color so the farmer could spot them across the fields, and worked a different number of hours.\n\nAt the end of the day, Farmer Odette has to fill out the timesheets.',
    ending: 'Farmer Odette paid everyone in cash and fresh wreaths, and all five signed up for next year.',
    cast: { one: 'worker', many: 'workers' }, names: ['Asher', 'Briar', 'Colette', 'Jude', 'Marisol', 'Wade'],
    categories: [
      cat('Chore', 'ran the', 'did not run the', ['Cocoa Stand', 'Goat Pen', 'Hayride', 'Tree Baler', 'Wreath Table']),
      cat('Gloves', 'wore the', 'did not wear the', ['Black Gloves', 'Green Gloves', 'Orange Gloves', 'Red Gloves', 'Yellow Gloves']),
      cat('Hours', 'worked', 'did not work', ['2 hours', '3 hours', '4 hours', '5 hours', '6 hours'], { order: 'lower', less: 'worked fewer hours than', more: 'worked more hours than' }),
    ],
  }),

  // ---------------------------------------------------------------- EXPERT
  S('expert', 'station', [5, 5], {
    theme: 'Christmas Eve station', title: 'Home for Christmas',
    story: 'On Christmas Eve, Union Station is packed with travelers hurrying home. Five old school friends, who promised years ago to meet under the big clock, are arriving on five different trains. Each one is coming from a different city, carrying a different gift, and stepping off at a different platform.\n\nThe friend who planned the reunion is waiting under the clock, trying to work out who arrives when.',
    ending: 'The five friends met under the clock at last, just as the station choir began to sing.',
    cast: { one: 'friend', many: 'friends' }, names: ['Alastair', 'Bernice', 'Cornelius', 'Delilah', 'Everett', 'Philippa'],
    categories: [
      cat('City', 'came from', 'did not come from', ['Baltimore', 'Charleston', 'Denver', 'Memphis', 'Portland']),
      cat('Gift', 'carried the', 'did not carry the', ['Fruitcake', 'Photo Album', 'Snow Globe', 'Wool Blanket', 'Music Box']),
      cat('Platform', 'arrived on', 'did not arrive on', ['Platform 2', 'Platform 4', 'Platform 6', 'Platform 8', 'Platform 10']),
      cat('Arrival', 'arrived at', 'did not arrive at', ['4:10 pm', '4:25 pm', '4:40 pm', '4:55 pm', '5:10 pm'], { order: 'earlier', less: 'arrived earlier than', more: 'arrived later than' }),
    ],
  }),
  S('expert', 'gingerbreadcomp', [5, 5], {
    theme: 'Gingerbread competition', title: 'The Grand Gingerbread Competition',
    story: 'The Grand Gingerbread Competition at the Maple Falls Hotel draws the finest bakers in the state. Five finalists each built a gingerbread landmark, iced it in a signature color and used a secret ingredient to keep it standing. The judges gave each one a different score out of ten.\n\nThe hotel manager wants to engrave the trophy, but the score cards were nibbled by a very guilty-looking dog.',
    ending: 'The winning landmark stood in the hotel lobby all season, guarded day and night from that very same dog.',
    cast: { one: 'baker', many: 'bakers' }, names: ['Benedict', 'Clarissa', 'Ignatius', 'Marguerite', 'Reginald', 'Theodora'],
    categories: [
      cat('Landmark', 'built the', 'did not build the', ['Big Ben', 'Eiffel Tower', 'Golden Gate', 'Leaning Tower', 'Space Needle']),
      cat('Icing', 'iced it in', 'did not ice it in', ['Lavender', 'Mint Green', 'Pale Blue', 'Rose Pink', 'Snow White']),
      cat('Secret', 'used', 'did not use', ['Caramel Glue', 'Extra Molasses', 'Royal Icing', 'Sugar Glass', 'Wafer Beams']),
      cat('Score', 'scored', 'did not score', ['6 points', '7 points', '8 points', '9 points', '10 points'], { order: 'lower', less: 'scored lower than', more: 'scored higher than' }),
    ],
  }),
  S('expert', 'snowflakes', [5, 5], {
    theme: 'Snowflake science fair', title: 'The Snowflake Science Fair',
    story: 'Ridgeview Middle School held a winter science fair, and five students studied snowflakes. Each one caught flakes on a different day, photographed a different snowflake shape under a microscope and built their project around a different question. Each project earned a different ribbon from the judges.\n\nThe science teacher is writing the certificates and needs every detail right.',
    ending: 'The five projects went on display at the town library, right next to a real microscope for visitors to try.',
    cast: { one: 'student', many: 'students' }, names: ['Anika', 'Bartholomew', 'Calliope', 'Dmitri', 'Eleanor', 'Hollis'],
    categories: [
      cat('Shape', 'photographed the', 'did not photograph the', ['Capped Column', 'Hollow Prism', 'Needle', 'Plate', 'Star Dendrite']),
      cat('Question', 'asked about', 'did not ask about', ['Air Pressure', 'Cloud Height', 'Humidity', 'Temperature', 'Wind Speed']),
      cat('Day', 'caught flakes on', 'did not catch flakes on', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], { order: 'earlier', less: 'caught flakes earlier in the week than', more: 'caught flakes later in the week than' }),
      cat('Ribbon', 'won the', 'did not win the', ['Blue Ribbon', 'Green Ribbon', 'Purple Ribbon', 'Red Ribbon', 'White Ribbon']),
    ],
  }),
  S('expert', 'nutcracker', [5, 5], {
    theme: 'Nutcracker rehearsal', title: 'The Nutcracker Dress Rehearsal',
    story: 'The Willowbrook Ballet is staging The Nutcracker, and the dress rehearsal is tonight. Five dancers each have a solo role, a pair of shoes tied with ribbons of a different color and a different practice studio. The stage manager called each dancer in at a different time for a final fitting.\n\nThe call sheet was left on a radiator and curled into a scroll, so the stage manager needs to rebuild it.',
    ending: 'The curtain rose on opening night to a full house, and not a single ribbon came untied.',
    cast: { one: 'dancer', many: 'dancers' }, names: ['Anastasia', 'Benoit', 'Camille', 'Dorian', 'Giselle', 'Lorenzo'],
    categories: [
      cat('Role', 'dances the', 'does not dance the', ['Mouse King', 'Snow Queen', 'Sugar Plum Fairy', 'Toy Soldier', 'Dew Drop Fairy']),
      cat('Ribbon', 'tied on the', 'did not tie on the', ['Coral Ribbons', 'Ivory Ribbons', 'Lilac Ribbons', 'Mint Ribbons', 'Navy Ribbons']),
      cat('Studio', 'practiced in', 'did not practice in', ['Studio A', 'Studio B', 'Studio C', 'Studio D', 'Studio E']),
      cat('Call', 'was called in at', 'was not called in at', ['5:00 pm', '5:20 pm', '5:40 pm', '6:00 pm', '6:20 pm'], { order: 'earlier', less: 'was called in earlier than', more: 'was called in later than' }),
    ],
  }),
  S('expert', 'raffle', [5, 5], {
    theme: 'Holiday bazaar raffle', title: 'The Holiday Bazaar Raffle',
    story: 'The Hillside Holiday Bazaar ends with a raffle, and this year five lucky neighbors each won a prize. Each winner held a ticket with a different number, had bought it at a different booth and was wearing a different festive accessory when their number was called.\n\nThe bazaar committee needs a list of winners for the town newsletter, but the raffle drum rolled off the stage.',
    ending: 'The committee printed the list with a big thank-you, and the bazaar raised enough to fix the town ice rink.',
    cast: { one: 'winner', many: 'winners' }, names: ['Alfreda', 'Bartley', 'Clementine', 'Duncan', 'Euphemia', 'Ferris'],
    categories: [
      cat('Prize', 'won the', 'did not win the', ['Cookie Hamper', 'Handmade Quilt', 'Sled', 'Spa Basket', 'Toy Train Set']),
      cat('Booth', 'bought a ticket at the', 'did not buy a ticket at the', ['Bake Sale Booth', 'Book Booth', 'Candle Booth', 'Craft Booth', 'Plant Booth']),
      cat('Accessory', 'wore the', 'did not wear the', ['Antler Headband', 'Bell Necklace', 'Holly Pin', 'Light-Up Bowtie', 'Tinsel Scarf']),
      cat('Ticket', 'held ticket', 'did not hold ticket', ['No. 104', 'No. 217', 'No. 339', 'No. 452', 'No. 586'], { order: 'lower', less: 'held a lower ticket number than', more: 'held a higher ticket number than' }),
    ],
  }),
  S('expert', 'skirace', [5, 5], {
    theme: 'Ski lodge race', title: 'The Christmas Week Ski Race',
    story: 'Every Christmas week, the guests at Summit Peak Lodge enter a friendly ski race down the mountain. Five skiers lined up at the top this year. Each one skied a different trail, wore a different jacket, and is staying in a different cabin at the lodge. They crossed the finish line one by one, in five different places.\n\nThe lodge owner is writing the results on the chalkboard in the dining hall.',
    ending: 'The winner got a golden cowbell, and everyone else got second helpings of pie, which they agreed was better.',
    cast: { one: 'skier', many: 'skiers' }, names: ['Annika', 'Bjorn', 'Corinne', 'Henrik', 'Ingrid', 'Soren'],
    categories: [
      cat('Trail', 'skied', 'did not ski', ['Avalanche Alley', 'Eagle Ridge', 'Frosty Glade', 'Pine Chute', 'Timber Run']),
      cat('Jacket', 'wore the', 'did not wear the', ['Black Jacket', 'Lime Jacket', 'Orange Jacket', 'Purple Jacket', 'Teal Jacket']),
      cat('Cabin', 'is staying in the', 'is not staying in the', ['Aspen Cabin', 'Bear Cabin', 'Fox Cabin', 'Lynx Cabin', 'Moose Cabin']),
      cat('Finish', 'finished', 'did not finish', ['1st', '2nd', '3rd', '4th', '5th'], { order: 'earlier', less: 'finished ahead of', more: 'finished behind' }),
    ],
  }),
  S('expert', 'inspection', [5, 5], {
    theme: 'Toy inspection', title: 'The Final Toy Inspection',
    story: 'On December 23rd, every toy at the North Pole gets one last inspection before it goes into the sack. Five inspector elves each checked a different toy at a different workbench, found one small problem to fix and signed off at a different time.\n\nThe chief inspector, Grizelda Pinecone, is famous for her spotless records, and this year\'s record has a few blank spaces.',
    ending: 'Grizelda Pinecone signed the last line with a flourish, and the toys were ready with a whole day to spare.',
    cast: { one: 'inspector', many: 'inspectors' }, names: ['Bauble', 'Crinkle', 'Dimple', 'Flurry', 'Gumdrop', 'Snickers'],
    categories: [
      cat('Toy', 'inspected the', 'did not inspect the', ['Dollhouse', 'Kite', 'Puppet', 'Robot', 'Telescope']),
      cat('Problem', 'fixed a', 'did not fix a', ['Bent Hinge', 'Loose Wheel', 'Missing Button', 'Squeaky Spring', 'Tangled String']),
      cat('Bench', 'worked at', 'did not work at', ['Bench 1', 'Bench 2', 'Bench 3', 'Bench 4', 'Bench 5']),
      cat('Sign-off', 'signed off at', 'did not sign off at', ['8:00 am', '9:00 am', '10:00 am', '11:00 am', '12:00 pm'], { order: 'earlier', less: 'signed off earlier than', more: 'signed off later than' }),
    ],
  }),
  S('expert', 'morning', [5, 5], {
    theme: 'Christmas morning', title: 'Christmas Morning at Grandpa\'s Farm',
    story: 'The whole family spent Christmas at Grandpa Abe\'s farmhouse, and five grandkids slept in the big upstairs room. On Christmas morning, each one woke up at a different time, unwrapped a different gift, helped with a different farm chore before breakfast and asked for a different breakfast treat.\n\nGrandpa Abe wants to tell the story at next year\'s dinner, so he needs to get every detail just right.',
    ending: 'Grandpa Abe told the story that night by the fire, and everyone agreed it was the best Christmas the farm had ever seen.',
    cast: { one: 'grandkid', many: 'grandkids' }, names: ['Abel', 'Birdie', 'Cosmo', 'Dottie', 'Elijah', 'Frankie'],
    categories: [
      cat('Gift', 'unwrapped the', 'did not unwrap the', ['Art Easel', 'Binoculars', 'Cowboy Boots', 'Fishing Rod', 'Train Set']),
      cat('Chore', 'was in charge of the', 'was not in charge of the', ['Egg Basket', 'Horse Feed', 'Milk Pail', 'Snow Shovel', 'Woodbox']),
      cat('Treat', 'asked for', 'did not ask for', ['Apple Fritters', 'Biscuits and Jam', 'Blueberry Muffins', 'Hot Oatmeal', 'Sausage and Eggs']),
      cat('Wake-up', 'woke up at', 'did not wake up at', ['5:30 am', '6:00 am', '6:30 am', '7:00 am', '7:30 am'], { order: 'earlier', less: 'woke up earlier than', more: 'woke up later than' }),
    ],
  }),
];
