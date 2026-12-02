// Puzzles 41 to 100 of the Christmas Puzzle Book: 60 more brand-new
// Christmas stories, written for this book only. Same shape as stories.mjs.

const S = (tier, art, size, def) => ({ tier, art, size, def });
const cat = (name, pos, neg, items, extra = {}) => ({ name, pos, neg, items, ...extra });
const ord = (order, less, more) => ({ order, less, more });

export const STORIES_2 = [
  // ------------------------------------------------------------------ EASY
  S('easy', 'mug', [3, 4], {
    theme: 'Cocoa bar', title: 'The Cocoa Bar at Aunt Lottie\'s',
    story: 'Aunt Lottie set up a hot cocoa bar in her kitchen on Christmas Eve, with homemade marshmallows cut into holiday shapes and a shelf of mismatched mugs. Each cousin built one cup of cocoa their own way.\n\nAunt Lottie wants to make the same cups again next year, so she needs to know who chose what.',
    ending: 'Aunt Lottie wrote everything on a recipe card and tucked it into the mug cupboard for next Christmas.',
    cast: { one: 'cousin', many: 'cousins' }, names: ['Benji', 'Coco', 'Danica', 'Emil', 'Faye'],
    categories: [
      cat('Marshmallow', 'chose the', 'did not choose the', ['Bell Marshmallow', 'Heart Marshmallow', 'Snowflake Marshmallow', 'Star Marshmallow', 'Tree Marshmallow']),
      cat('Mug', 'drank from the', 'did not drink from the', ['Elk Mug', 'Lighthouse Mug', 'Plaid Mug', 'Polka Dot Mug', 'Robin Mug']),
    ],
  }),
  S('easy', 'snowman', [3, 4], {
    theme: 'Snow angels', title: 'Snow Angels After School',
    story: 'The first real snow of December fell during math class, and by three o\'clock it was deep enough for snow angels. Four friends each ran to a different spot to make the perfect angel, bundled up in snowsuits of different colors.\n\nTheir parents want to know where all that snow in the hallway came from.',
    ending: 'The friends hung their snowsuits by the radiator and promised to stomp their boots next time.',
    cast: { one: 'friend', many: 'friends' }, names: ['Aria', 'Bo', 'Cybil', 'Dario', 'Elia'],
    categories: [
      cat('Spot', 'made an angel in the', 'did not make an angel in the', ['Backyard', 'Ball Field', 'Front Yard', 'Park', 'Schoolyard']),
      cat('Snowsuit', 'wore the', 'did not wear the', ['Navy Snowsuit', 'Orange Snowsuit', 'Pink Snowsuit', 'Purple Snowsuit', 'Yellow Snowsuit']),
    ],
  }),
  S('easy', 'letters', [3, 4], {
    theme: 'Christmas cards', title: 'The Christmas Card Assembly Line',
    story: 'Every December the four Holloway sisters spend one long evening at the kitchen table writing Christmas cards. Each sister picks her own card design and her own holiday stamp, and they pass the stack along like an assembly line.\n\nTheir mother found a pile of cards with no names on the envelopes.',
    ending: 'The sisters signed the last envelopes at midnight and carried the whole stack to the post office in a laundry basket.',
    cast: { one: 'sister', many: 'sisters' }, names: ['Adele', 'Bernadine', 'Colleen', 'Darla', 'Edie'],
    categories: [
      cat('Card', 'chose the', 'did not choose the', ['Cardinal Card', 'Lantern Card', 'Sleigh Card', 'Snowy Barn Card', 'Wreath Card']),
      cat('Stamp', 'used the', 'did not use the', ['Bell Stamp', 'Dove Stamp', 'Holly Stamp', 'Poinsettia Stamp', 'Star Stamp']),
    ],
  }),
  S('easy', 'pet', [3, 4], {
    theme: 'Shelter adoptions', title: 'Home for the Holidays',
    story: 'The Riverside animal shelter held a holiday adoption day, and four puppies went home with new families. Each family picked a puppy and a bright new collar from the gift table by the door.\n\nThe shelter keeps careful records, but the puppy names got scribbled on the wrong lines.',
    ending: 'All four puppies spent Christmas morning chewing wrapping paper, which is exactly how it should be.',
    cast: { one: 'family', many: 'families' }, names: ['Alcott', 'Barlow', 'Crane', 'Dunmore', 'Everly'],
    categories: [
      cat('Puppy', 'adopted the', 'did not adopt the', ['Beagle Puppy', 'Corgi Puppy', 'Husky Puppy', 'Poodle Puppy', 'Terrier Puppy']),
      cat('Collar', 'chose the', 'did not choose the', ['Candy Cane Collar', 'Jingle Bell Collar', 'Plaid Collar', 'Snowflake Collar', 'Velvet Collar']),
    ],
  }),
  S('easy', 'lights', [3, 4], {
    theme: 'Window paintings', title: 'Painting the Shop Windows',
    story: 'Every year the art club at Brookside High paints holiday pictures on the shop windows along Main Street. Each student was given one shop and painted one picture with washable paint.\n\nThe shop owners love the windows and want to thank the right artist.',
    ending: 'The windows stayed up until New Year\'s Day, when the art club came back with buckets and sponges.',
    cast: { one: 'artist', many: 'artists' }, names: ['Ainsley', 'Brock', 'Celine', 'Dev', 'Esther'],
    categories: [
      cat('Picture', 'painted the', 'did not paint the', ['Dancing Elves', 'Polar Bear', 'Santa\'s Sleigh', 'Snowy Village', 'Toy Soldiers']),
      cat('Shop', 'painted the window of the', 'did not paint the window of the', ['Bakery', 'Barber Shop', 'Bookstore', 'Flower Shop', 'Hardware Store']),
    ],
  }),
  S('easy', 'tree', [3, 4], {
    theme: 'Tree toppers', title: 'The Tree Topper Tradition',
    story: 'In the Fairweather family, each grown child hosts their own Christmas and each one has a favorite tree topper handed down from Grandma. Their trees stand in different rooms, depending on where the house has space.\n\nGrandma is making the rounds this week and wants to know where to find each topper.',
    ending: 'Grandma visited every tree and said each one looked exactly the way it should.',
    cast: { one: 'host', many: 'hosts' }, names: ['Abner', 'Brenda', 'Carson', 'Dolores', 'Ezekiel'],
    categories: [
      cat('Topper', 'put up the', 'did not put up the', ['Angel', 'Glass Owl', 'Gold Star', 'Red Bow', 'Snowflake']),
      cat('Room', 'set up the tree in the', 'did not set up the tree in the', ['Den', 'Dining Room', 'Library', 'Living Room', 'Sunroom']),
    ],
  }),
  S('easy', 'ornament', [3, 4], {
    theme: 'Garland stringing', title: 'Stringing Garlands with Troop 14',
    story: 'Scout Troop 14 spent a snowy afternoon stringing garlands for the town hall tree. Each scout strung one kind of garland on a spool of different colored thread, and the troop leader kept count.\n\nThe town clerk wants to hang the garlands in a nice pattern, so she needs to know which scout made which.',
    ending: 'The town hall tree had never looked so homemade, and everyone said it was the best one yet.',
    cast: { one: 'scout', many: 'scouts' }, names: ['Amos', 'Briony', 'Cal', 'Dara', 'Ezra'],
    categories: [
      cat('Garland', 'strung', 'did not string', ['Cranberries', 'Dried Oranges', 'Paper Rings', 'Pinecones', 'Popcorn']),
      cat('Thread', 'used', 'did not use', ['Blue Thread', 'Gold Thread', 'Green Thread', 'Red Thread', 'White Thread']),
    ],
  }),
  S('easy', 'gift', [3, 4], {
    theme: 'Movie night', title: 'Christmas Movie Night',
    story: 'Four friends piled onto the living room floor for their yearly Christmas movie marathon. Each one brought a different snack to share and claimed a different blanket from the cedar chest.\n\nBy the third movie the snacks were gone and the blankets were tangled, and nobody could remember who brought what.',
    ending: 'They fell asleep before the last movie ended and agreed to finish it next year.',
    cast: { one: 'friend', many: 'friends' }, names: ['Alba', 'Boone', 'Cleo', 'Dillon', 'Eden'],
    categories: [
      cat('Snack', 'brought the', 'did not bring the', ['Caramel Corn', 'Cheese Straws', 'Fudge', 'Pretzel Bites', 'Sugar Cookies']),
      cat('Blanket', 'claimed the', 'did not claim the', ['Fleece Blanket', 'Knit Blanket', 'Patchwork Quilt', 'Plaid Blanket', 'Sherpa Blanket']),
    ],
  }),
  S('easy', 'carolers', [3, 4], {
    theme: 'Bell ringers', title: 'The Bell Ringers of Ashford',
    story: 'Every Saturday in December, volunteers ring bells outside the shops in Ashford to collect coins for the food pantry. Each volunteer rang a different bell outside a different shop.\n\nThe pantry director wants to thank each volunteer and needs to know who stood where.',
    ending: 'The volunteers collected enough to fill the pantry shelves through February.',
    cast: { one: 'volunteer', many: 'volunteers' }, names: ['Alma', 'Basil', 'Cora', 'Dewey', 'Etta'],
    categories: [
      cat('Bell', 'rang the', 'did not ring the', ['Brass Bell', 'Cowbell', 'Glass Bell', 'Silver Bell', 'Sleigh Bells']),
      cat('Shop', 'stood outside the', 'did not stand outside the', ['Bank', 'Grocery Store', 'Library', 'Pharmacy', 'Post Office']),
    ],
  }),
  S('easy', 'snowman', [3, 4], {
    theme: 'Snowball fight', title: 'The Great Snowball War',
    story: 'On the last day before winter break, the kids on Cedar Street split into teams for the great snowball war. Each team captain built a fort in a different spot and planted a flag of a different color on top.\n\nThe war ended in a truce, but the parents want to know whose fort flattened the flower bed.',
    ending: 'The captains agreed to rebuild the flower bed together in the spring, snowball-free.',
    cast: { one: 'captain', many: 'captains' }, names: ['Axel', 'Bree', 'Colby', 'Della', 'Emmet'],
    categories: [
      cat('Fort', 'built a fort by the', 'did not build a fort by the', ['Big Oak', 'Driveway', 'Flower Bed', 'Garage', 'Mailbox']),
      cat('Flag', 'planted the', 'did not plant the', ['Black Flag', 'Blue Flag', 'Green Flag', 'Red Flag', 'White Flag']),
    ],
  }),
  S('easy', 'cookies', [3, 4], {
    theme: 'Holiday lunchboxes', title: 'The Holiday Lunchbox Surprise',
    story: 'On the last school day before Christmas, Mr. Fenwick packed festive lunches for his four children. Each lunchbox held a different sandwich and a different cookie, with a little note tucked inside.\n\nThe lunchboxes all came home empty, but the notes got mixed up.',
    ending: 'Mr. Fenwick found the notes stuck to the fridge that evening, each one signed with a doodle.',
    cast: { one: 'child', many: 'children' }, names: ['Albie', 'Bettina', 'Cass', 'Dot', 'Elmer'],
    categories: [
      cat('Sandwich', 'had the', 'did not have the', ['Cheese Sandwich', 'Egg Salad', 'Ham Sandwich', 'Peanut Butter', 'Turkey Sandwich']),
      cat('Cookie', 'found the', 'did not find the', ['Gingerbread Man', 'Linzer Cookie', 'Macaroon', 'Shortbread', 'Spritz Cookie']),
    ],
  }),
  S('easy', 'gift', [3, 4], {
    theme: 'Toy drive', title: 'The Firehouse Toy Drive',
    story: 'The Lakeside firehouse runs a toy drive every December, and the big boxes by the door fill up fast. Four neighbors dropped off a toy on the same morning, each into a different box.\n\nThe fire chief wants to send thank-you notes, so she needs to know who gave what.',
    ending: 'The fire truck delivered every toy on Christmas Eve, sirens off and lights twinkling.',
    cast: { one: 'neighbor', many: 'neighbors' }, names: ['Augusta', 'Barrett', 'Cecil', 'Daphne', 'Elwood'],
    categories: [
      cat('Toy', 'gave the', 'did not give the', ['Art Kit', 'Baby Doll', 'Building Blocks', 'Soccer Ball', 'Toy Truck']),
      cat('Box', 'used the', 'did not use the', ['Blue Box', 'Green Box', 'Red Box', 'Striped Box', 'Yellow Box']),
    ],
  }),
  S('easy', 'reindeer', [3, 4], {
    theme: 'Winter zoo', title: 'Feeding Time at the Winter Zoo',
    story: 'The Pinehurst Zoo stays open on winter evenings with lights strung through the trees. Four zookeepers each cared for a different cold-weather animal and handed out a different holiday treat.\n\nThe zoo\'s newsletter wants a photo of each keeper with the right animal.',
    ending: 'The animals enjoyed their treats, and the reindeer even posed for the camera.',
    cast: { one: 'keeper', many: 'keepers' }, names: ['Alvin', 'Bonnie', 'Clark', 'Dena', 'Earl'],
    categories: [
      cat('Animal', 'fed the', 'did not feed the', ['Arctic Foxes', 'Penguins', 'Polar Bears', 'Reindeer', 'Snowy Owls']),
      cat('Treat', 'handed out', 'did not hand out', ['Apple Slices', 'Carrot Sticks', 'Fish Pops', 'Frozen Berries', 'Ice Cakes']),
    ],
  }),
  S('easy', 'ornament', [3, 4], {
    theme: 'First ornaments', title: 'Baby\'s First Ornament',
    story: 'At the Moreno family Christmas, every grandchild has a special ornament with their name and birth year painted on it. This year four young cousins were old enough to hang their own.\n\nGrandma Inez wants to snap a photo of each child beside the right ornament.',
    ending: 'Grandma Inez framed the photos, and they now hang right beside the tree every December.',
    cast: { one: 'cousin', many: 'cousins' }, names: ['Alejandro', 'Bea', 'Camila', 'Diego', 'Elena'],
    categories: [
      cat('Ornament', 'hung the', 'did not hang the', ['Bear Ornament', 'Bird Ornament', 'Bunny Ornament', 'Moon Ornament', 'Whale Ornament']),
      cat('Color', 'chose the', 'did not choose the', ['Blue Hook', 'Gold Hook', 'Green Hook', 'Red Hook', 'Silver Hook']),
    ],
  }),
  S('easy', 'mitten', [3, 4], {
    theme: 'Hat knitting', title: 'The Knitting Circle\'s Hats',
    story: 'The Thursday knitting circle at the community center knits warm hats every December for the children\'s shelter. This year each knitter finished one hat in a different style and a different yarn.\n\nThe shelter director wants to write a thank-you note for each hat.',
    ending: 'Every child at the shelter went out sledding in a brand-new hat on Christmas Day.',
    cast: { one: 'knitter', many: 'knitters' }, names: ['Arlene', 'Bertie', 'Cornelia', 'Dorris', 'Eunice'],
    categories: [
      cat('Hat', 'knit the', 'did not knit the', ['Beanie', 'Bobble Hat', 'Earflap Hat', 'Slouch Hat', 'Stocking Cap']),
      cat('Yarn', 'used', 'did not use', ['Cream Yarn', 'Forest Yarn', 'Mustard Yarn', 'Rainbow Yarn', 'Teal Yarn']),
    ],
  }),

  // ---------------------------------------------------------------- MEDIUM
  S('medium', 'cookies', [4, 4], {
    theme: 'Christmas Eve dinner', title: 'Christmas Eve at the Big Table',
    story: 'The Abernathy clan gathers every Christmas Eve, and every relative brings one dish in one of Grandma\'s serving bowls. They arrive one at a time, stamping snow off their boots.\n\nGrandma wants the table set before the last guest arrives, so she needs to know who brings what and when.',
    ending: 'Grandma said grace, the bowls went around, and nobody left the table hungry.',
    cast: { one: 'relative', many: 'relatives' }, names: ['Agatha', 'Bruno', 'Corinna', 'Dexter', 'Evangeline'],
    categories: [
      cat('Dish', 'brought the', 'did not bring the', ['Glazed Ham', 'Green Beans', 'Mashed Potatoes', 'Sweet Rolls', 'Yam Casserole']),
      cat('Bowl', 'used the', 'did not use the', ['Blue Bowl', 'Cream Bowl', 'Glass Bowl', 'Holly Bowl', 'Wooden Bowl']),
      cat('Arrival', 'arrived at', 'did not arrive at', ['4:00 pm', '4:15 pm', '4:30 pm', '4:45 pm', '5:00 pm'], ord('earlier', 'arrived earlier than', 'arrived later than')),
    ],
  }),
  S('medium', 'workshop', [4, 4], {
    theme: 'Elf hiding spots', title: 'Where Did the Elf Hide?',
    story: 'Four families on Sparrow Lane each have a little felt elf who hides somewhere new every night in December. The kids compare notes at the bus stop each morning.\n\nOn the first day of the month, each elf turned up in a different place, played a different prank and showed up on a different day.',
    ending: 'The kids agreed the elves were getting sneakier every year.',
    cast: { one: 'family', many: 'families' }, names: ['Ashby', 'Brandt', 'Collier', 'Dalton', 'Easton'],
    categories: [
      cat('Spot', 'found their elf in the', 'did not find their elf in the', ['Bookshelf', 'Cereal Box', 'Chandelier', 'Fish Tank Stand', 'Fridge']),
      cat('Prank', 'woke up to', 'did not wake up to', ['Flour Snow Angels', 'Paper Chain', 'Rolled Socks', 'Toilet Paper Tree', 'Toy Parade']),
      cat('Day', 'first saw the elf on', 'did not first see the elf on', ['Dec 1', 'Dec 2', 'Dec 3', 'Dec 4', 'Dec 5'], ord('earlier', 'first saw the elf earlier than', 'first saw the elf later than')),
    ],
  }),
  S('medium', 'sweater', [4, 4], {
    theme: 'Jingle bell run', title: 'The Jingle Bell Fun Run',
    story: 'The Jingle Bell Fun Run winds through Cobblestone Park every December, and most runners wear something silly. Four coworkers entered together, each in a different costume and each wearing a different bib color.\n\nThe race photographer wants to label the finish line photos.',
    ending: 'All four coworkers crossed the line jingling and went straight to the pancake tent.',
    cast: { one: 'runner', many: 'runners' }, names: ['Andre', 'Belinda', 'Conrad', 'Dina', 'Eamon'],
    categories: [
      cat('Costume', 'ran as a', 'did not run as a', ['Candy Cane', 'Christmas Tree', 'Gingerbread Man', 'Nutcracker', 'Snowman']),
      cat('Bib', 'wore a', 'did not wear a', ['Blue Bib', 'Gold Bib', 'Green Bib', 'Red Bib', 'White Bib']),
      cat('Time', 'finished in', 'did not finish in', ['24 minutes', '27 minutes', '30 minutes', '33 minutes', '36 minutes'], ord('shorter', 'finished faster than', 'finished slower than')),
    ],
  }),
  S('medium', 'santa', [4, 4], {
    theme: 'Santa visits', title: 'Visiting Santa at Maple Mall',
    story: 'The line to visit Santa at Maple Mall wound past the fountain on the Saturday before Christmas. Four children each whispered a different wish, wore a different bow or bowtie and had their turn at a different time.\n\nThe photo booth is printing pictures and needs the right name on each one.',
    ending: 'Santa gave each child a candy cane and a wink, and every one of them left smiling.',
    cast: { one: 'child', many: 'children' }, names: ['Ariel', 'Bennett', 'Carmen', 'Darius', 'Eloise'],
    categories: [
      cat('Wish', 'wished for the', 'did not wish for the', ['Bicycle', 'Dollhouse', 'Microscope', 'Race Track', 'Tea Set']),
      cat('Bow', 'wore the', 'did not wear the', ['Gold Bow', 'Green Bowtie', 'Plaid Bow', 'Red Bowtie', 'Velvet Bow']),
      cat('Turn', 'sat with Santa at', 'did not sit with Santa at', ['10:00', '10:10', '10:20', '10:30', '10:40'], ord('earlier', 'sat with Santa earlier than', 'sat with Santa later than')),
    ],
  }),
  S('medium', 'market', [4, 4], {
    theme: 'Craft fair', title: 'The Church Hall Craft Fair',
    story: 'The Saint Brigid\'s craft fair fills the church hall with tables of handmade gifts every December. Four crafters shared one row, each selling a different craft made from a different material at a numbered table.\n\nThe organizer is drawing a map for next year and needs every detail.',
    ending: 'Every table sold out by noon, and the crafters celebrated with cider and leftover cookies.',
    cast: { one: 'crafter', many: 'crafters' }, names: ['Annette', 'Bertram', 'Claudette', 'Denton', 'Edwina'],
    categories: [
      cat('Craft', 'sold', 'did not sell', ['Bird Feeders', 'Coasters', 'Picture Frames', 'Tote Bags', 'Wind Chimes']),
      cat('Material', 'worked with', 'did not work with', ['Clay', 'Driftwood', 'Felt', 'Glass Beads', 'Tin']),
      cat('Table', 'had', 'did not have', ['Table 1', 'Table 2', 'Table 3', 'Table 4', 'Table 5'], ord('lower', 'had a lower table number than', 'had a higher table number than')),
    ],
  }),
  S('medium', 'wrapping', [4, 4], {
    theme: 'Gift wrap booth', title: 'The Gift Wrap Booth',
    story: 'The high school band runs a gift wrapping booth at the mall to raise money for their spring trip. Four band members each worked a different shift, used a different paper and wrapped a different number of gifts.\n\nThe band director needs the numbers for the fundraising chart.',
    ending: 'The band raised enough for the trip, plus new reeds for the clarinets.',
    cast: { one: 'band member', many: 'band members' }, names: ['Alonzo', 'Brielle', 'Chester', 'Dahlia', 'Edgar'],
    categories: [
      cat('Instrument', 'plays the', 'does not play the', ['Clarinet', 'Drums', 'Flute', 'Trombone', 'Trumpet']),
      cat('Paper', 'wrapped with', 'did not wrap with', ['Candy Stripe Paper', 'Gold Foil Paper', 'Map Paper', 'Moose Paper', 'Silver Paper']),
      cat('Gifts', 'wrapped', 'did not wrap', ['20 gifts', '25 gifts', '30 gifts', '35 gifts', '40 gifts'], ord('lower', 'wrapped fewer gifts than', 'wrapped more gifts than')),
    ],
  }),
  S('medium', 'car', [4, 4], {
    theme: 'Snowplows', title: 'The Snowplow Crew',
    story: 'When a foot of snow fell overnight on December 20th, the Millbrook road crew rolled out before dawn. Four drivers each cleared a different route in a truck painted a different color, starting at a different time.\n\nThe town supervisor has to log each route before the mayor calls.',
    ending: 'Every road in Millbrook was clear by breakfast, and the crew got a standing ovation at the diner.',
    cast: { one: 'driver', many: 'drivers' }, names: ['Arlo', 'Bernard', 'Cassie', 'Duke', 'Edna'],
    categories: [
      cat('Route', 'cleared', 'did not clear', ['Church Road', 'Hill Street', 'Main Street', 'Mill Road', 'School Lane']),
      cat('Truck', 'drove the', 'did not drive the', ['Blue Truck', 'Green Truck', 'Orange Truck', 'White Truck', 'Yellow Truck']),
      cat('Start', 'started at', 'did not start at', ['3:00 am', '3:30 am', '4:00 am', '4:30 am', '5:00 am'], ord('earlier', 'started earlier than', 'started later than')),
    ],
  }),
  S('medium', 'gingerman', [4, 4], {
    theme: 'Cookie decorating', title: 'The Cookie Decorating Class',
    story: 'The Sugar Spoon bakery held a cookie decorating class for kids on a Saturday in December. Four young decorators each chose a cookie shape and an icing color, and the baker wrote down their ages on the sign-up sheet.\n\nThe baker is boxing up the cookies and wants each box to go home with the right child.',
    ending: 'The cookies made it home in one piece, though several were nibbled in the car.',
    cast: { one: 'decorator', many: 'decorators' }, names: ['Anya', 'Barney', 'Chloe', 'Desi', 'Enzo'],
    categories: [
      cat('Shape', 'decorated the', 'did not decorate the', ['Bell Cookie', 'Mitten Cookie', 'Reindeer Cookie', 'Snowflake Cookie', 'Stocking Cookie']),
      cat('Icing', 'used', 'did not use', ['Blue Icing', 'Green Icing', 'Pink Icing', 'Red Icing', 'Yellow Icing']),
      cat('Age', 'is', 'is not', ['6 years old', '7 years old', '8 years old', '9 years old', '10 years old'], ord('lower', 'is younger than', 'is older than')),
    ],
  }),
  S('medium', 'parade', [4, 4], {
    theme: 'Puppet show', title: 'The Holiday Puppet Show',
    story: 'The children\'s museum put on a holiday puppet show with homemade puppets and a painted cardboard stage. Four puppeteers each worked a different puppet, wore a different colored glove and performed in a different spot in the show.\n\nThe museum wants to print the program for the second show.',
    ending: 'The second show sold out too, and the moose puppet signed autographs afterward.',
    cast: { one: 'puppeteer', many: 'puppeteers' }, names: ['Abel', 'Bianca', 'Cyril', 'Delia', 'Emory'],
    categories: [
      cat('Puppet', 'worked the', 'did not work the', ['Grumpy Moose', 'Little Elf', 'Snow Owl', 'Toy Soldier', 'Wise Penguin']),
      cat('Glove', 'wore the', 'did not wear the', ['Black Glove', 'Green Glove', 'Purple Glove', 'Red Glove', 'White Glove']),
      cat('Order', 'went on', 'did not go on', ['1st', '2nd', '3rd', '4th', '5th'], ord('earlier', 'went on before', 'went on after')),
    ],
  }),
  S('medium', 'choir', [4, 4], {
    theme: 'Radio requests', title: 'Christmas Requests on WKRB',
    story: 'On Christmas Eve, the little radio station WKRB takes song requests from listeners all over the valley. Four callers got through, each from a different town, each asking for a different song at a different time.\n\nThe DJ wants to read a shout-out for each caller on the morning show.',
    ending: 'The DJ played every request and signed off with a jingle bell and a Merry Christmas.',
    cast: { one: 'caller', many: 'callers' }, names: ['Ambrose', 'Bethany', 'Clyde', 'Doreen', 'Elliot'],
    categories: [
      cat('Song', 'asked for', 'did not ask for', ['Jingle Bell Rock', 'Let It Snow', 'Silver Bells', 'Sleigh Ride', 'White Christmas']),
      cat('Town', 'called from', 'did not call from', ['Bridgeton', 'Clearwater', 'Elk Falls', 'Granite', 'Hollow Creek']),
      cat('Call', 'called at', 'did not call at', ['7:05 pm', '7:20 pm', '7:35 pm', '7:50 pm', '8:05 pm'], ord('earlier', 'called earlier than', 'called later than')),
    ],
  }),
  S('medium', 'sled', [4, 4], {
    theme: 'Loading the sleigh', title: 'Loading the Sleigh',
    story: 'On Christmas Eve afternoon, the loading elves fill Santa\'s sleigh one sack at a time. Four elves each packed a sack of a different color with a different kind of toy, and each sack weighed a different amount.\n\nThe sleigh master must balance the load, so the numbers have to be exactly right.',
    ending: 'The sleigh balanced perfectly, and the reindeer lifted off without a wobble.',
    cast: { one: 'elf', many: 'elves' }, names: ['Acorn', 'Bluebell', 'Cinnamon', 'Dandelion', 'Ember'],
    categories: [
      cat('Sack', 'packed the', 'did not pack the', ['Blue Sack', 'Brown Sack', 'Green Sack', 'Red Sack', 'Striped Sack']),
      cat('Toys', 'filled it with', 'did not fill it with', ['Board Games', 'Books', 'Dolls', 'Kites', 'Toy Cars']),
      cat('Weight', 'packed', 'did not pack', ['40 pounds', '50 pounds', '60 pounds', '70 pounds', '80 pounds'], ord('lower', 'packed a lighter sack than', 'packed a heavier sack than')),
    ],
  }),
  S('medium', 'inn', [4, 4], {
    theme: 'Senior center wreaths', title: 'Wreaths at Willowmere',
    story: 'Volunteers from the garden club hang fresh wreaths on every door at the Willowmere senior residence. Four volunteers each made a different wreath with a different ribbon and hung it on a different apartment door.\n\nThe residents loved them and want to thank the right volunteers.',
    ending: 'The residents invited the volunteers back for tea and carols the next Sunday.',
    cast: { one: 'volunteer', many: 'volunteers' }, names: ['Aurelia', 'Boris', 'Cleta', 'Dean', 'Elsa'],
    categories: [
      cat('Wreath', 'made the', 'did not make the', ['Berry Wreath', 'Cedar Wreath', 'Magnolia Wreath', 'Pinecone Wreath', 'Boxwood Wreath']),
      cat('Ribbon', 'tied on the', 'did not tie on the', ['Burlap Ribbon', 'Gold Ribbon', 'Plaid Ribbon', 'Red Ribbon', 'Velvet Ribbon']),
      cat('Door', 'decorated', 'did not decorate', ['Room 101', 'Room 104', 'Room 107', 'Room 110', 'Room 113'], ord('lower', 'decorated a lower room number than', 'decorated a higher room number than')),
    ],
  }),
  S('medium', 'gift', [4, 4], {
    theme: 'Jigsaw race', title: 'The Christmas Jigsaw Race',
    story: 'The Ellington family holds a jigsaw race every year on the day after Christmas. Four cousins each tackled a different holiday puzzle with a different number of pieces, fueled by a different snack.\n\nUncle Ray, who keeps the trophy, needs the facts before he engraves it.',
    ending: 'The cousins finished with one piece missing each, which, Uncle Ray says, is a family tradition.',
    cast: { one: 'cousin', many: 'cousins' }, names: ['Augie', 'Belle', 'Cormac', 'Daisy', 'Elton'],
    categories: [
      cat('Puzzle', 'built the', 'did not build the', ['Covered Bridge', 'Gingerbread Town', 'Night Sky Sleigh', 'Ornament Pile', 'Snowy Cabin']),
      cat('Snack', 'snacked on', 'did not snack on', ['Candied Pecans', 'Clementines', 'Leftover Pie', 'Peppermint Bark', 'Trail Mix']),
      cat('Pieces', 'built a puzzle with', 'did not build a puzzle with', ['300 pieces', '500 pieces', '750 pieces', '1,000 pieces', '1,500 pieces'], ord('lower', 'built a smaller puzzle than', 'built a bigger puzzle than')),
    ],
  }),
  S('medium', 'mail', [4, 4], {
    theme: 'Post office line', title: 'The Long Line at the Post Office',
    story: 'Three days before Christmas, the line at the Fairview post office stretched out the door. Four customers each mailed one package to a different city, wrapped in a different way, and each package weighed a different amount.\n\nThe postal clerk needs the details for her tracking log.',
    ending: 'Every package arrived on Christmas Eve, just in the nick of time.',
    cast: { one: 'customer', many: 'customers' }, names: ['Adrian', 'Blanche', 'Curtis', 'Doris', 'Emmanuel'],
    categories: [
      cat('City', 'mailed a package to', 'did not mail a package to', ['Austin', 'Chicago', 'Phoenix', 'Seattle', 'Tampa']),
      cat('Wrapping', 'used a', 'did not use a', ['Bubble Mailer', 'Flat Rate Box', 'Padded Envelope', 'Shoebox', 'Tube']),
      cat('Weight', 'mailed a package weighing', 'did not mail a package weighing', ['1 pound', '2 pounds', '3 pounds', '4 pounds', '5 pounds'], ord('lower', 'mailed a lighter package than', 'mailed a heavier package than')),
    ],
  }),
  S('medium', 'recipes', [4, 4], {
    theme: 'Pie sale', title: 'The Holiday Pie Sale',
    story: 'The volunteer fire department holds a pie sale every December, and the bakers take it very seriously. Four bakers each brought a different pie with a different crust design, and each pie sold for a different price.\n\nThe treasurer needs to know which pie brought in what.',
    ending: 'The pie sale paid for a new set of boots for the whole crew.',
    cast: { one: 'baker', many: 'bakers' }, names: ['Amelia', 'Burt', 'Celestine', 'Duane', 'Eileen'],
    categories: [
      cat('Pie', 'baked the', 'did not bake the', ['Apple Pie', 'Cherry Pie', 'Chess Pie', 'Mince Pie', 'Sweet Potato Pie']),
      cat('Crust', 'topped it with a', 'did not top it with a', ['Braided Crust', 'Crumb Top', 'Lattice Crust', 'Leaf Cutouts', 'Star Cutouts']),
      cat('Price', 'sold a pie for', 'did not sell a pie for', ['$12', '$15', '$18', '$21', '$24'], ord('lower', 'sold a pie for less than', 'sold a pie for more than')),
    ],
  }),
  S('medium', 'snowman', [4, 4], {
    theme: 'Snow sculptures', title: 'The Snow Sculpture Garden',
    story: 'The Frost Festival in Whitlow fills the park with snow sculptures every December. Four sculptors each carved a different figure using a different tool, and each sculpture stood a different height.\n\nThe festival judges are writing the plaques for each sculpture.',
    ending: 'The sculptures stood proud until a warm spell in January turned them into puddles.',
    cast: { one: 'sculptor', many: 'sculptors' }, names: ['Anders', 'Brigid', 'Cosimo', 'Della', 'Erik'],
    categories: [
      cat('Sculpture', 'carved the', 'did not carve the', ['Dragon', 'Ice Castle', 'Mermaid', 'Polar Bear', 'Sea Turtle']),
      cat('Tool', 'used a', 'did not use a', ['Chisel', 'Garden Trowel', 'Ice Pick', 'Shovel', 'Spatula']),
      cat('Height', 'built one', 'did not build one', ['4 feet tall', '5 feet tall', '6 feet tall', '7 feet tall', '8 feet tall'], ord('lower', 'built a shorter sculpture than', 'built a taller sculpture than')),
    ],
  }),
  S('medium', 'lights', [4, 4], {
    theme: 'Light tour bus', title: 'The Holiday Lights Bus Tour',
    story: 'The town trolley runs a holiday lights tour every night in December. Four passengers on Friday\'s tour each sat in a different row, sipped a different drink and voted for a different house as their favorite.\n\nThe tour guide counts the votes on the way back to the depot.',
    ending: 'The winning house got a ribbon on its front door and a trolley horn salute.',
    cast: { one: 'passenger', many: 'passengers' }, names: ['Augustus', 'Bridgette', 'Clifford', 'Daria', 'Everett'],
    categories: [
      cat('House', 'voted for the', 'did not vote for the', ['Candy Land House', 'Dancing Lights House', 'Igloo House', 'Nativity House', 'Toy Shop House']),
      cat('Drink', 'sipped', 'did not sip', ['Apple Cider', 'Cocoa', 'Eggnog', 'Mint Tea', 'Wassail']),
      cat('Row', 'sat in', 'did not sit in', ['Row 1', 'Row 2', 'Row 3', 'Row 4', 'Row 5'], ord('lower', 'sat nearer the front than', 'sat nearer the back than')),
    ],
  }),
  S('medium', 'ornament', [4, 4], {
    theme: 'Glassblowing', title: 'The Glassblower\'s Apprentices',
    story: 'Old Mr. Halvorsen blows glass ornaments in his tiny shop by the harbor, and this winter four apprentices learned the craft. Each apprentice made one ornament in a different shape and a different color, and each ornament took a different number of tries.\n\nMr. Halvorsen is putting price tags on them for the shop window.',
    ending: 'Mr. Halvorsen hung all four in the window, and they sold before the glass was even cool.',
    cast: { one: 'apprentice', many: 'apprentices' }, names: ['Anselm', 'Britta', 'Caius', 'Dagny', 'Elof'],
    categories: [
      cat('Shape', 'blew the', 'did not blow the', ['Acorn', 'Bell', 'Icicle', 'Pear', 'Teardrop']),
      cat('Color', 'made it', 'did not make it', ['Amber', 'Cobalt', 'Emerald', 'Ruby', 'Violet']),
      cat('Tries', 'needed', 'did not need', ['2 tries', '3 tries', '4 tries', '5 tries', '6 tries'], ord('lower', 'needed fewer tries than', 'needed more tries than')),
    ],
  }),

  // ------------------------------------------------------------------ HARD
  S('hard', 'inn', [4, 5], {
    theme: 'Lighthouse deliveries', title: 'Christmas Boats to the Lighthouses',
    story: 'Five lighthouses stand on the rocky islands off Gull Point, and their keepers can only get Christmas packages by boat. This year the mail boat made five trips on five different days. Each keeper received a different gift at a different lighthouse.\n\nThe boat captain keeps a logbook, but the sea spray made a mess of it.',
    ending: 'On Christmas night all five lights flashed twice at the same moment, the keepers\' way of saying thank you.',
    cast: { one: 'keeper', many: 'keepers' }, names: ['Abigail', 'Bartholomew', 'Clementine', 'Dunstan', 'Ermengarde', 'Fergus'],
    categories: [
      cat('Lighthouse', 'keeps', 'does not keep', ['Cape Light', 'Gull Rock', 'Heron Isle', 'Seal Point', 'Storm Head']),
      cat('Gift', 'received the', 'did not receive the', ['Fruit Basket', 'Knit Sweater', 'Radio', 'Telescope', 'Wool Socks']),
      cat('Day', 'got the package on', 'did not get the package on', ['Dec 18', 'Dec 19', 'Dec 20', 'Dec 21', 'Dec 22'], ord('earlier', 'got the package earlier than', 'got the package later than')),
    ],
  }),
  S('hard', 'gift', [4, 5], {
    theme: 'Hospital visits', title: 'Christmas Visits at Mercy Hospital',
    story: 'On Christmas Day, five volunteers visited the patients at Mercy Hospital. Each volunteer was assigned a different floor, led a different activity and handed out a different treat.\n\nThe volunteer coordinator wants to plan next year\'s visits and needs to know who did what.',
    ending: 'The patients said it was the merriest Christmas the hospital had ever had.',
    cast: { one: 'volunteer', many: 'volunteers' }, names: ['Annabel', 'Bram', 'Celia', 'Dorian', 'Estelle', 'Fenwick'],
    categories: [
      cat('Activity', 'led', 'did not lead', ['Bingo', 'Card Making', 'Caroling', 'Puppet Show', 'Story Time']),
      cat('Treat', 'handed out', 'did not hand out', ['Candy Canes', 'Clementines', 'Cocoa Packets', 'Cookies', 'Fuzzy Socks']),
      cat('Floor', 'visited', 'did not visit', ['Floor 1', 'Floor 2', 'Floor 3', 'Floor 4', 'Floor 5'], ord('lower', 'visited a lower floor than', 'visited a higher floor than')),
    ],
  }),
  S('hard', 'tree', [4, 5], {
    theme: 'Tree auction', title: 'The Festival of Trees Auction',
    story: 'The Festival of Trees fills the convention center with decorated Christmas trees that are auctioned off for the children\'s hospital. Five local businesses each decorated one tree in a different theme, and each tree sold for a different winning bid.\n\nThe festival chair is writing thank-you letters to each business owner.',
    ending: 'The auction raised a record amount, and every tree went home with a happy family.',
    cast: { one: 'owner', many: 'owners' }, names: ['Ariadne', 'Barnabas', 'Cosette', 'Desmond', 'Euphemia', 'Felix'],
    categories: [
      cat('Business', 'runs the', 'does not run the', ['Bakery', 'Dental Office', 'Garden Center', 'Hardware Store', 'Toy Shop']),
      cat('Theme', 'decorated a', 'did not decorate a', ['Candyland Tree', 'Gingham Tree', 'Nutcracker Tree', 'Snowy Owl Tree', 'Woodland Tree']),
      cat('Bid', 'sold a tree for', 'did not sell a tree for', ['$400', '$550', '$700', '$850', '$1,000'], ord('lower', 'sold a tree for less than', 'sold a tree for more than')),
    ],
  }),
  S('hard', 'reindeer', [4, 5], {
    theme: 'Christmas bird count', title: 'The Christmas Bird Count',
    story: 'Every December, bird watchers spread out across Kestrel County for the Christmas bird count. Five birders each watched from a different spot, spotted a different bird first and counted a different number of birds by the end of the day.\n\nThe count leader is tallying everything for the national report.',
    ending: 'The count set a new county record, and the birders celebrated with chili at the nature center.',
    cast: { one: 'birder', many: 'birders' }, names: ['Aldous', 'Bettina', 'Clarence', 'Delphine', 'Emerson', 'Flora'],
    categories: [
      cat('Bird', 'spotted a', 'did not spot a', ['Blue Jay', 'Cardinal', 'Chickadee', 'Snow Bunting', 'Woodpecker']),
      cat('Spot', 'watched from the', 'did not watch from the', ['Cattail Marsh', 'Church Steeple', 'Farm Field', 'Mill Pond', 'Pine Woods']),
      cat('Count', 'counted', 'did not count', ['42 birds', '58 birds', '73 birds', '89 birds', '104 birds'], ord('lower', 'counted fewer birds than', 'counted more birds than')),
    ],
  }),
  S('hard', 'gift', [4, 5], {
    theme: 'Food drive', title: 'The Classroom Food Drive',
    story: 'Five classes at Lincoln Elementary competed in the holiday food drive. Each teacher\'s class collected one main item, kept it in a bin of a different color and collected a different number of cans and boxes.\n\nThe principal is announcing the winner at the holiday assembly and needs the numbers.',
    ending: 'The food bank truck needed two trips to carry it all away.',
    cast: { one: 'teacher', many: 'teachers' }, names: ['Mrs. Abbott', 'Mr. Benton', 'Ms. Calloway', 'Mr. Delgado', 'Mrs. Ellery', 'Ms. Fontaine'],
    categories: [
      cat('Item', 'collected', 'did not collect', ['Canned Soup', 'Cereal', 'Green Beans', 'Pasta', 'Peanut Butter']),
      cat('Bin', 'used the', 'did not use the', ['Blue Bin', 'Green Bin', 'Orange Bin', 'Purple Bin', 'Red Bin']),
      cat('Total', 'collected', 'did not collect', ['80 items', '95 items', '110 items', '125 items', '140 items'], ord('lower', 'collected fewer items than', 'collected more items than')),
    ],
  }),
  S('hard', 'skate', [4, 5], {
    theme: 'Ice fishing derby', title: 'The Christmas Week Ice Fishing Derby',
    story: 'During Christmas week, the frozen surface of Loon Lake fills with little huts for the ice fishing derby. Five anglers each caught one prize fish, using a different bait, and each fish weighed a different amount.\n\nThe derby judge needs to fill out the prize board before the awards supper.',
    ending: 'The fish were all released back through the ice, and the anglers swapped stories late into the night.',
    cast: { one: 'angler', many: 'anglers' }, names: ['Abner', 'Bridget', 'Cletus', 'Dagmar', 'Ephraim', 'Freda'],
    categories: [
      cat('Fish', 'caught a', 'did not catch a', ['Bluegill', 'Crappie', 'Perch', 'Pike', 'Walleye']),
      cat('Bait', 'used', 'did not use', ['Jig', 'Minnow', 'Spoon Lure', 'Wax Worm', 'Corn']),
      cat('Weight', 'caught one weighing', 'did not catch one weighing', ['1 pound', '2 pounds', '3 pounds', '4 pounds', '5 pounds'], ord('lower', 'caught a lighter fish than', 'caught a heavier fish than')),
    ],
  }),
  S('hard', 'train', [4, 5], {
    theme: 'Model trains', title: 'The Model Train Show',
    story: 'The Rail Fans Club sets up a model train show at the museum every December, and the trains loop through snowy villages and tiny tunnels. Five members each brought a different engine and ran it on a layout with a different theme, each with a different length of track.\n\nThe museum is printing a guide for visitors.',
    ending: 'Children pressed their noses to the glass all month, and the club signed up twelve new members.',
    cast: { one: 'member', many: 'members' }, names: ['Alfred', 'Benedetta', 'Cuthbert', 'Dottie', 'Emmerich', 'Gertie'],
    categories: [
      cat('Engine', 'ran the', 'did not run the', ['Diesel Engine', 'Electric Engine', 'Logging Engine', 'Steam Engine', 'Trolley']),
      cat('Layout', 'built the', 'did not build the', ['Canyon Layout', 'Harbor Layout', 'Mountain Layout', 'North Pole Layout', 'Village Layout']),
      cat('Track', 'laid', 'did not lay', ['20 feet', '30 feet', '40 feet', '50 feet', '60 feet'], ord('lower', 'laid less track than', 'laid more track than')),
    ],
  }),
  S('hard', 'farm', [4, 5], {
    theme: 'Nativity animals', title: 'The Living Nativity',
    story: 'The Bethany Farm living nativity brings real animals to the church lawn every Christmas Eve. Five young handlers each cared for a different animal kept in a different stall, and each one fed their animal at a different time.\n\nThe farm manager wants a schedule for next year.',
    ending: 'The animals behaved beautifully, except for the goat, who ate part of the shepherd\'s robe.',
    cast: { one: 'handler', many: 'handlers' }, names: ['Ada', 'Barnaby', 'Clover', 'Dashiell', 'Ellery', 'Fern'],
    categories: [
      cat('Animal', 'cared for the', 'did not care for the', ['Camel', 'Cow', 'Donkey', 'Goat', 'Sheep']),
      cat('Stall', 'used the', 'did not use the', ['Cedar Stall', 'Hay Stall', 'Lantern Stall', 'Oak Stall', 'Straw Stall']),
      cat('Feeding', 'fed the animal at', 'did not feed the animal at', ['5:00 pm', '5:30 pm', '6:00 pm', '6:30 pm', '7:00 pm'], ord('earlier', 'fed the animal earlier than', 'fed the animal later than')),
    ],
  }),
  S('hard', 'sweater', [4, 5], {
    theme: 'Knitting club', title: 'The Sweater Knitting Challenge',
    story: 'The Purl Sisters knitting club challenged its members to finish a Christmas sweater by December 20th. Five knitters each made a sweater with a different pattern in a different yarn, and each one spent a different number of hours on it.\n\nThe club newsletter is printing a story about the challenge.',
    ending: 'All five sweaters were finished on time and worn proudly to the club\'s Christmas party.',
    cast: { one: 'knitter', many: 'knitters' }, names: ['Agnes', 'Beryl', 'Constance', 'Dulcie', 'Edith', 'Fanny'],
    categories: [
      cat('Pattern', 'knit the', 'did not knit the', ['Argyle Pattern', 'Cable Pattern', 'Fair Isle Pattern', 'Reindeer Pattern', 'Snowflake Pattern']),
      cat('Yarn', 'used', 'did not use', ['Alpaca Yarn', 'Cashmere Yarn', 'Cotton Yarn', 'Merino Yarn', 'Mohair Yarn']),
      cat('Hours', 'spent', 'did not spend', ['30 hours', '35 hours', '40 hours', '45 hours', '50 hours'], ord('lower', 'spent fewer hours than', 'spent more hours than')),
    ],
  }),
  S('hard', 'lights', [4, 5], {
    theme: 'Window displays', title: 'The Department Store Windows',
    story: 'Every year the department stores on Grand Avenue unveil their holiday windows on the same night, and crowds line the sidewalks. Five window designers each built a different display for a different store, and a newspaper ranked them from 1st to 5th.\n\nThe paper wants to print a map of the winners.',
    ending: 'The crowds kept coming until New Year\'s, and every window got its own fan club.',
    cast: { one: 'designer', many: 'designers' }, names: ['Adelaide', 'Bastien', 'Clarissa', 'Dominic', 'Esmeralda', 'Florian'],
    categories: [
      cat('Display', 'built the', 'did not build the', ['Arctic Circus', 'Clockwork Toys', 'Dancing Bears', 'Enchanted Forest', 'Snow Globe City']),
      cat('Store', 'designed for', 'did not design for', ['Bellamy\'s', 'Crowley\'s', 'Hartwell\'s', 'Linden\'s', 'Mayfair\'s']),
      cat('Rank', 'ranked', 'did not rank', ['1st', '2nd', '3rd', '4th', '5th'], ord('earlier', 'ranked above', 'ranked below')),
    ],
  }),
  S('hard', 'snowman', [4, 5], {
    theme: 'Elf snowball tournament', title: 'The North Pole Snowball Tournament',
    story: 'On the first day of rest after Christmas, the elves hold a snowball tournament behind the stables. Five team captains each led a different team, wore a different hat and finished with a different number of points.\n\nThe referee, a very patient polar bear, needs to post the final scores.',
    ending: 'The polar bear declared the tournament a draw and challenged all five teams to a rematch.',
    cast: { one: 'captain', many: 'captains' }, names: ['Bumble', 'Cricket', 'Dewdrop', 'Fiddle', 'Muffin', 'Tinker'],
    categories: [
      cat('Team', 'leads the', 'does not lead the', ['Blizzards', 'Frostbites', 'Icicles', 'Snowballers', 'Yetis']),
      cat('Hat', 'wore the', 'did not wear the', ['Earmuff Hat', 'Jester Hat', 'Pom-Pom Hat', 'Stocking Hat', 'Top Hat']),
      cat('Points', 'scored', 'did not score', ['12 points', '15 points', '18 points', '21 points', '24 points'], ord('lower', 'scored fewer points than', 'scored more points than')),
    ],
  }),
  S('hard', 'reindeer', [4, 5], {
    theme: 'Carriage rides', title: 'Carriage Rides in Hollybrook Park',
    story: 'Horse-drawn carriages carry families around snowy Hollybrook Park every evening in December. Five drivers each drove a different horse, pulled a carriage of a different color and started their first ride at a different time.\n\nThe stable owner needs a schedule for Christmas week.',
    ending: 'The horses got extra oats on Christmas Day, and the drivers got the day off.',
    cast: { one: 'driver', many: 'drivers' }, names: ['Alistair', 'Beatrix', 'Cornelius', 'Drusilla', 'Ellsworth', 'Gwendolyn'],
    categories: [
      cat('Horse', 'drove', 'did not drive', ['Biscuit', 'Duchess', 'Maple', 'Thunder', 'Whisper']),
      cat('Carriage', 'drove the', 'did not drive the', ['Black Carriage', 'Cream Carriage', 'Green Carriage', 'Red Carriage', 'White Carriage']),
      cat('Start', 'started at', 'did not start at', ['5:00 pm', '5:30 pm', '6:00 pm', '6:30 pm', '7:00 pm'], ord('earlier', 'started earlier than', 'started later than')),
    ],
  }),
  S('hard', 'book', [4, 5], {
    theme: 'Holiday spelling bee', title: 'The Holiday Spelling Bee',
    story: 'The Wintergreen school district held a holiday spelling bee, and every final word had something to do with Christmas. Five spellers reached the final round, each wearing a different sweater, each spelling a different final word and each finishing in a different place.\n\nThe district newsletter needs the results.',
    ending: 'All five spellers got a trophy shaped like a candy cane, which they agreed was spelled correctly.',
    cast: { one: 'speller', many: 'spellers' }, names: ['Atticus', 'Beatriz', 'Cedric', 'Dulcinea', 'Ignacio', 'Juliet'],
    categories: [
      cat('Word', 'spelled', 'did not spell', ['Mistletoe', 'Nutcracker', 'Poinsettia', 'Reindeer', 'Wassail']),
      cat('Sweater', 'wore the', 'did not wear the', ['Blue Sweater', 'Cardigan', 'Fair Isle Sweater', 'Red Sweater', 'Turtleneck']),
      cat('Place', 'finished', 'did not finish', ['1st', '2nd', '3rd', '4th', '5th'], ord('earlier', 'finished ahead of', 'finished behind')),
    ],
  }),
  S('hard', 'ornament', [4, 5], {
    theme: 'Ornament factory', title: 'The Ornament Factory',
    story: 'At the Starlight ornament factory, painters work by hand at long tables near the windows. On Monday five painters each painted a different design in a different main color and finished a different number of ornaments.\n\nThe floor manager has to fill out the shipping form before the trucks arrive.',
    ending: 'The trucks left on time, carrying thousands of tiny paintings to trees all over the country.',
    cast: { one: 'painter', many: 'painters' }, names: ['Aurora', 'Benedikt', 'Caterina', 'Dmitri', 'Elspeth', 'Gustav'],
    categories: [
      cat('Design', 'painted the', 'did not paint the', ['Cardinal Design', 'Church Design', 'Covered Bridge', 'Santa Face', 'Skating Pond']),
      cat('Color', 'used mostly', 'did not use mostly', ['Blue', 'Gold', 'Green', 'Red', 'Silver']),
      cat('Count', 'finished', 'did not finish', ['30 ornaments', '40 ornaments', '50 ornaments', '60 ornaments', '70 ornaments'], ord('lower', 'finished fewer ornaments than', 'finished more ornaments than')),
    ],
  }),
  S('hard', 'cookies', [4, 5], {
    theme: 'Christmas Eve bakery', title: 'The Midnight Bakery',
    story: 'On Christmas Eve, the bakers at Rosewood Bakery start work long before dawn so the shelves are full when the doors open. Five bakers each baked a different bread in a different oven, and each one started at a different time.\n\nThe owner, who arrives at six, wants to know who to thank for each loaf.',
    ending: 'The line stretched down the block by seven, and every loaf was gone by nine.',
    cast: { one: 'baker', many: 'bakers' }, names: ['Ansel', 'Bernadette', 'Clovis', 'Dorothy', 'Emile', 'Fleur'],
    categories: [
      cat('Bread', 'baked the', 'did not bake the', ['Cinnamon Swirl', 'Cranberry Loaf', 'Panettone', 'Stollen', 'Sourdough']),
      cat('Oven', 'used the', 'did not use the', ['Brick Oven', 'Convection Oven', 'Deck Oven', 'Rack Oven', 'Steam Oven']),
      cat('Start', 'started at', 'did not start at', ['1:00 am', '2:00 am', '3:00 am', '4:00 am', '5:00 am'], ord('earlier', 'started earlier than', 'started later than')),
    ],
  }),

  // ---------------------------------------------------------------- EXPERT
  S('expert', 'reindeer', [5, 5], {
    theme: 'Sleigh route', title: 'Planning the Christmas Eve Route',
    story: 'Every year five reindeer take turns leading the sleigh over a different country. This year the route planners need every detail settled. Each lead reindeer guides the sleigh over a different country, where children leave out a different snack and the houses have a different kind of roof. The stops come one after another, from 1st to 5th.\n\nThe head planner has drawn the route, but the chart is full of gaps.',
    ending: 'The sleigh made every stop on time, and the reindeer finished every snack along the way.',
    cast: { one: 'reindeer', many: 'reindeer' }, names: ['Aurora', 'Blizzard', 'Cocoa', 'Drift', 'Ember', 'Flurry'],
    categories: [
      cat('Country', 'leads over', 'does not lead over', ['Brazil', 'Iceland', 'Italy', 'Japan', 'Scotland']),
      cat('Snack', 'finds', 'does not find', ['Carrots', 'Cheese', 'Clementines', 'Oat Cakes', 'Rice Cakes']),
      cat('Roof', 'lands on', 'does not land on', ['Flat Roofs', 'Red Tiles', 'Slate Roofs', 'Thatch Roofs', 'Tin Roofs']),
      cat('Stop', 'leads the', 'does not lead the', ['1st stop', '2nd stop', '3rd stop', '4th stop', '5th stop'], ord('earlier', 'leads an earlier stop than', 'leads a later stop than')),
    ],
  }),
  S('expert', 'ballet', [5, 5], {
    theme: 'Holiday ball', title: 'The Winter Ball at the Grand Hotel',
    story: 'The Grand Hotel\'s Winter Ball is the most elegant night of the season. Five guests caught everyone\'s eye this year. Each one wore a different color, danced a different dance first, sat at a different table and arrived at a different time.\n\nThe society reporter needs every detail right for tomorrow\'s paper.',
    ending: 'The ball ended at midnight with snow falling outside the ballroom windows, just as everyone had hoped.',
    cast: { one: 'guest', many: 'guests' }, names: ['Annalise', 'Bartholomew', 'Coralie', 'Desmond', 'Ottoline', 'Percival'],
    categories: [
      cat('Color', 'wore', 'did not wear', ['Burgundy', 'Emerald', 'Ivory', 'Midnight Blue', 'Silver']),
      cat('Dance', 'danced the', 'did not dance the', ['Foxtrot', 'Quickstep', 'Rumba', 'Tango', 'Waltz']),
      cat('Table', 'sat at the', 'did not sit at the', ['Holly Table', 'Ivy Table', 'Juniper Table', 'Laurel Table', 'Mistletoe Table']),
      cat('Arrival', 'arrived at', 'did not arrive at', ['7:00 pm', '7:15 pm', '7:30 pm', '7:45 pm', '8:00 pm'], ord('earlier', 'arrived earlier than', 'arrived later than')),
    ],
  }),
  S('expert', 'station', [5, 5], {
    theme: 'Christmas cruise', title: 'The Christmas Cruise',
    story: 'Five friends booked a Caribbean cruise over Christmas to escape the snow. Each one booked a cabin on a different deck, fell in love with a different port, signed up for a different excursion and ordered a different Christmas dinner.\n\nThey are making a scrapbook and need to get every memory right.',
    ending: 'The friends agreed that a sandy Christmas was wonderful, but they missed the snow just a little.',
    cast: { one: 'friend', many: 'friends' }, names: ['Abigail', 'Barrett', 'Cecily', 'Dalton', 'Ernestine', 'Fitzgerald'],
    categories: [
      cat('Port', 'loved', 'did not love', ['Aruba', 'Barbados', 'Cozumel', 'Grand Cayman', 'Nassau']),
      cat('Excursion', 'went', 'did not go', ['Cave Diving', 'Horseback Riding', 'Kayaking', 'Snorkeling', 'Zip-Lining']),
      cat('Dinner', 'ordered the', 'did not order the', ['Beef Wellington', 'Lobster Tail', 'Roast Duck', 'Roast Turkey', 'Vegetable Pie']),
      cat('Deck', 'stayed on', 'did not stay on', ['Deck 3', 'Deck 5', 'Deck 7', 'Deck 9', 'Deck 11'], ord('lower', 'stayed on a lower deck than', 'stayed on a higher deck than')),
    ],
  }),
  S('expert', 'book', [5, 5], {
    theme: 'Holiday film festival', title: 'The Holiday Film Festival',
    story: 'The Northfield Holiday Film Festival shows short films made by local filmmakers. Five directors had films in this year\'s lineup. Each film played in a different theater, won a different award and ran for a different number of minutes, and each director made a different kind of film.\n\nThe festival program needs to be reprinted with the winners.',
    ending: 'Every film played to a full house, and the popcorn machine broke from overuse.',
    cast: { one: 'director', many: 'directors' }, names: ['Augustin', 'Bellamy', 'Cosima', 'Dashiell', 'Evangelina', 'Fitz'],
    categories: [
      cat('Kind', 'made a', 'did not make a', ['Cartoon', 'Comedy', 'Documentary', 'Musical', 'Mystery']),
      cat('Theater', 'showed the film in the', 'did not show the film in the', ['Bijou', 'Capitol', 'Orpheum', 'Palace', 'Rialto']),
      cat('Award', 'won the', 'did not win the', ['Audience Award', 'Best Music', 'Best Picture', 'Best Script', 'Judges\' Choice']),
      cat('Length', 'made a film running', 'did not make a film running', ['8 minutes', '12 minutes', '16 minutes', '20 minutes', '24 minutes'], ord('shorter', 'made a shorter film than', 'made a longer film than')),
    ],
  }),
  S('expert', 'station', [5, 5], {
    theme: 'Snowed-in airport', title: 'Snowbound at Gate 9',
    story: 'A storm grounded every flight at Bayview Airport on December 23rd, and five strangers ended up sharing a long row of seats. Each was flying to a different city from a different gate, reading a different book and scheduled to depart at a different time.\n\nBy morning they were friends, and they want to keep in touch.',
    ending: 'The storm cleared by noon, and the five new friends waved goodbye from five different gates.',
    cast: { one: 'traveler', many: 'travelers' }, names: ['Ambrose', 'Belinda', 'Cassius', 'Dolores', 'Everard', 'Philomena'],
    categories: [
      cat('City', 'was flying to', 'was not flying to', ['Atlanta', 'Boston', 'Dallas', 'Denver', 'Miami']),
      cat('Gate', 'was waiting at', 'was not waiting at', ['Gate 3', 'Gate 5', 'Gate 9', 'Gate 12', 'Gate 15']),
      cat('Book', 'was reading', 'was not reading', ['A Cookbook', 'A Mystery', 'A Poetry Book', 'A Romance', 'A Travel Guide']),
      cat('Departure', 'was set to leave at', 'was not set to leave at', ['6:00 am', '7:00 am', '8:00 am', '9:00 am', '10:00 am'], ord('earlier', 'was set to leave earlier than', 'was set to leave later than')),
    ],
  }),
  S('expert', 'workshop', [5, 5], {
    theme: 'Toy design contest', title: 'The Toy Design Contest',
    story: 'Santa holds a contest every year to find new toys for the workshop. Five elf inventors entered this year. Each invented a different toy made of a different material, painted it a different color and won a different number of votes from the other elves.\n\nSanta wants the full results before he chooses which toys to build.',
    ending: 'Santa liked all five toys so much that he added every one to next year\'s list.',
    cast: { one: 'inventor', many: 'inventors' }, names: ['Cobble', 'Gizmo', 'Ratchet', 'Sparkle', 'Widget', 'Zippy'],
    categories: [
      cat('Toy', 'invented the', 'did not invent the', ['Bouncing Moon', 'Hover Top', 'Singing Robot', 'Talking Globe', 'Walking Bear']),
      cat('Material', 'used', 'did not use', ['Cloth', 'Copper', 'Glass', 'Rubber', 'Wood']),
      cat('Color', 'painted it', 'did not paint it', ['Aqua', 'Crimson', 'Lavender', 'Lime', 'Tangerine']),
      cat('Votes', 'won', 'did not win', ['14 votes', '22 votes', '31 votes', '39 votes', '47 votes'], ord('lower', 'won fewer votes than', 'won more votes than')),
    ],
  }),
  S('expert', 'lights', [5, 5], {
    theme: 'Christmas village contest', title: 'The Miniature Christmas Village',
    story: 'The library hosts a miniature Christmas village contest every December. Five collectors each built a different centerpiece building, lit it with a different kind of light, added a different little figure and received a different score from the judges.\n\nThe librarian wants to print a card for each display.',
    ending: 'The villages stayed on display through January, and visitors came from three towns over to see them.',
    cast: { one: 'collector', many: 'collectors' }, names: ['Aldrich', 'Bernadine', 'Crispin', 'Dorothea', 'Edmund', 'Florence'],
    categories: [
      cat('Building', 'built the', 'did not build the', ['Bakery', 'Clock Tower', 'Firehouse', 'Schoolhouse', 'Train Depot']),
      cat('Light', 'lit it with', 'did not light it with', ['Candles', 'Fairy Lights', 'Gas Lamps', 'Lanterns', 'Spotlights']),
      cat('Figure', 'added the', 'did not add the', ['Baker Figure', 'Caroler Figure', 'Dog Figure', 'Mail Carrier', 'Skater Figure']),
      cat('Score', 'scored', 'did not score', ['82', '86', '90', '94', '98'], ord('lower', 'scored lower than', 'scored higher than')),
    ],
  }),
  S('expert', 'choir', [5, 5], {
    theme: 'Holiday orchestra', title: 'The Holiday Pops Orchestra',
    story: 'The Holiday Pops Orchestra plays one concert every December, and five musicians get to play a featured solo. Each soloist plays a different instrument, plays a different holiday piece, sits in a different section of the stage and has played with the orchestra for a different number of years.\n\nThe conductor is writing the introductions for the concert.',
    ending: 'The audience demanded two encores, and the conductor happily gave them three.',
    cast: { one: 'musician', many: 'musicians' }, names: ['Anatole', 'Brunhilde', 'Casimir', 'Desdemona', 'Eberhard', 'Felicity'],
    categories: [
      cat('Instrument', 'plays the', 'does not play the', ['Cello', 'Harp', 'Oboe', 'Piano', 'Violin']),
      cat('Piece', 'plays', 'does not play', ['Carol of the Bells', 'Greensleeves', 'Russian Dance', 'Sleigh Ride', 'Waltz of the Flowers']),
      cat('Section', 'sits on the', 'does not sit on the', ['Center Riser', 'Front Left', 'Front Right', 'Back Left', 'Back Right']),
      cat('Years', 'has played for', 'has not played for', ['3 years', '6 years', '9 years', '12 years', '15 years'], ord('lower', 'has played fewer years than', 'has played more years than')),
    ],
  }),
  S('expert', 'morning', [5, 5], {
    theme: 'Family reunion', title: 'The Christmas Reunion Photo',
    story: 'The Whitaker family gathered from all over the country for a Christmas reunion. For the big photo, five cousins stood in the front row. Each cousin came from a different state, wore a different holiday sweater, brought a different dish to the potluck and is a different age.\n\nGrandma Whitaker wants to label the back of the photo for the family album.',
    ending: 'The photo came out perfect on the twelfth try, and Grandma framed it above the fireplace.',
    cast: { one: 'cousin', many: 'cousins' }, names: ['Alvin', 'Bernice', 'Cordell', 'Darlene', 'Emmitt', 'Fannie'],
    categories: [
      cat('State', 'came from', 'did not come from', ['Georgia', 'Maine', 'Montana', 'Ohio', 'Oregon']),
      cat('Sweater', 'wore the', 'did not wear the', ['Gingerbread Sweater', 'Llama Sweater', 'Nutcracker Sweater', 'Penguin Sweater', 'Tree Sweater']),
      cat('Dish', 'brought the', 'did not bring the', ['Ambrosia', 'Cornbread', 'Deviled Eggs', 'Mac and Cheese', 'Pound Cake']),
      cat('Age', 'is', 'is not', ['28 years old', '33 years old', '38 years old', '43 years old', '48 years old'], ord('lower', 'is younger than', 'is older than')),
    ],
  }),
  S('expert', 'gift', [5, 5], {
    theme: 'Scavenger hunt', title: 'The Christmas Scavenger Hunt',
    story: 'The Maplewood Youth Club held a Christmas scavenger hunt across town. Five teams set off at the same time, each led by a different captain. Each team wore a different color, found its last clue at a different place, won a different prize and finished in a different place.\n\nThe club leader needs the results for the awards night.',
    ending: 'Every team finished, and the club leader declared them all champions of Christmas cheer.',
    cast: { one: 'captain', many: 'captains' }, names: ['Ashton', 'Bryony', 'Callum', 'Delaney', 'Emrys', 'Farrah'],
    categories: [
      cat('Color', 'led the', 'did not lead the', ['Blue Team', 'Gold Team', 'Green Team', 'Red Team', 'Silver Team']),
      cat('Last clue', 'found the last clue at the', 'did not find the last clue at the', ['Bandstand', 'Fire Station', 'Library', 'Town Clock', 'Water Tower']),
      cat('Prize', 'won the', 'did not win the', ['Board Game', 'Cocoa Kit', 'Movie Passes', 'Pizza Party', 'Sled']),
      cat('Finish', 'finished', 'did not finish', ['1st', '2nd', '3rd', '4th', '5th'], ord('earlier', 'finished ahead of', 'finished behind')),
    ],
  }),
  S('expert', 'science', [5, 5], {
    theme: 'Weather station', title: 'The North Pole Weather Station',
    story: 'Before the sleigh can fly on Christmas Eve, the North Pole weather station checks the sky. Five weather elves each worked a different instrument, climbed a different tower, took a different reading and started a different shift.\n\nThe chief forecaster needs a complete report before Santa takes off.',
    ending: 'The forecast was clear skies and a light tailwind, perfect for flying.',
    cast: { one: 'weather elf', many: 'weather elves' }, names: ['Breezy', 'Cloudberry', 'Drizzle', 'Gale', 'Misty', 'Sleet'],
    categories: [
      cat('Instrument', 'worked the', 'did not work the', ['Barometer', 'Rain Gauge', 'Snow Ruler', 'Thermometer', 'Wind Vane']),
      cat('Tower', 'climbed the', 'did not climb the', ['Candy Tower', 'Ice Tower', 'Star Tower', 'Stone Tower', 'Timber Tower']),
      cat('Reading', 'reported', 'did not report', ['Calm Winds', 'Clear Skies', 'Deep Cold', 'Fresh Snow', 'High Pressure']),
      cat('Shift', 'started at', 'did not start at', ['6 pm', '7 pm', '8 pm', '9 pm', '10 pm'], ord('earlier', 'started earlier than', 'started later than')),
    ],
  }),
  S('expert', 'gift', [5, 5], {
    theme: 'The last presents', title: 'The Last Five Presents',
    story: 'On Christmas Eve night, after the younger kids were asleep, five older siblings stayed up to sneak one last look under the tree. Each one found a present with their name on it, wrapped in a different paper, tagged with a different color, hidden in a different spot and of a different size.\n\nBy morning they had worked out every detail without opening a single one.',
    ending: 'On Christmas morning, all five guessed what was inside their present, and all five were wrong.',
    cast: { one: 'sibling', many: 'siblings' }, names: ['Annabeth', 'Benedict', 'Clementine', 'Dorian', 'Evelina', 'Franklin'],
    categories: [
      cat('Paper', 'found a present in', 'did not find a present in', ['Gingham Paper', 'Newspaper', 'Reindeer Paper', 'Shiny Foil', 'Tartan Paper']),
      cat('Tag', 'found the', 'did not find the', ['Blue Tag', 'Gold Tag', 'Green Tag', 'Red Tag', 'White Tag']),
      cat('Spot', 'found it', 'did not find it', ['Behind the Tree', 'By the Fireplace', 'In a Stocking', 'On the Piano', 'Under the Couch']),
      cat('Size', 'found one', 'did not find one', ['6 inches long', '9 inches long', '12 inches long', '18 inches long', '24 inches long'], ord('lower', 'found a smaller present than', 'found a bigger present than')),
    ],
  }),
];
