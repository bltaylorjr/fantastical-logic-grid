// Real-world facts for story settings (December 2026, Bobby: "scrub online for
// key data and process logical storylines that match the puzzle ... do this as
// a standard part of all puzzle generators when applicable, verify for accuracy").
//
// Each topic has a short list of true facts about its holiday, season or
// occasion, each with the page it was checked against (`source`). A Logic Grid
// story gets one fact line (story.js), chosen to match the puzzle: a fact whose
// `about` names one of the puzzle's own categories is preferred (a puzzle about
// noisemakers hears where noisemakers came from), and a fact with an empty
// `about` fits any puzzle of the topic.
//
// Rules (engine/test/guard-tests.js checks every one, and the guard checks the
// finished story):
//   - true and checked against `source` (an https page from a reliable publisher)
//   - one or two sentences, 8 to 35 words, no digits or number words, so a
//     fact can never be mistaken for a clue about times, ages or counts
//   - never names an item from the topic's grid lists or a cast name, so it can
//     never be mistaken for a clue either
//   - `about` names only categories the topic really has
//
// Adding facts: append to a topic's list (or add a topic key, 'theme/topic').
// Keep the wording plain and friendly for all ages.
const NG_NY = 'https://www.nationalgeographic.com/travel/article/new-years-around-the-world';
const NG_DATELINE = 'https://www.nationalgeographic.com/culture/article/new-year-map-first-last-countries-international-date-line';
const LS_NY = 'https://www.livescience.com/57344-the-origin-of-7-new-years-traditions-revealed.html';
const HIST_XMAS = 'https://www.history.com/articles/christmas-traditions-history';
const MF_HALLOWEEN = 'https://www.mentalfloss.com/holidays/halloween/origins-15-spooky-halloween-traditions';
const HIST_THANKS = 'https://www.history.com/articles/thanksgiving-history-trivia-facts';
const PBS_JULY4 = 'https://www.pbs.org/newshour/nation/what-to-know-about-fourth-of-july-holiday-origins-and-traditions';
const MF_VALENTINE = 'https://www.mentalfloss.com/holidays/valentines-day-facts';
const HIST_EASTER = 'https://www.history.com/articles/easter-symbols';
const HIST_HANUKKAH = 'https://www.history.com/articles/hanukkah-traditions-origins';
const BRIT_DIWALI = 'https://www.britannica.com/topic/Diwali-Hindu-festival';
const BRIT_LUNAR = 'https://www.britannica.com/topic/Chinese-New-Year';
const HIST_PATRICK = 'https://www.history.com/articles/st-patricks-day-symbols-and-traditions';
const HIST_KWANZAA = 'https://www.history.com/articles/kwanzaa-history';
const HIST_EID = 'https://www.history.com/articles/eid-al-fitr';
const TAD_ADHA = 'https://www.timeanddate.com/holidays/muslim/eid-al-adha';
const HIST_NOWRUZ = 'https://www.history.com/articles/nowruz-persian-new-year';
const HIST_HOLI = 'https://www.history.com/articles/holi';
const RMC_VAISAKHI = 'https://religionmediacentre.org.uk/factsheets/sikh-vaisakhi/';
const HIST_PASSOVER = 'https://www.history.com/articles/passover';
const LR_VESAK = 'https://www.lionsroar.com/vesak-buddha-day/';
const HIST_RH = 'https://www.history.com/articles/rosh-hashanah-history';
const NG_BIRTHDAY = 'https://www.nationalgeographic.com/history/article/history-of-birthday-candles';
const CL_WEDDING = 'https://countrylife.co.uk/luxury/style/curious-questions-brides-throw-bouquets-wear-veils-wear-something-old-new-borrowed-blue-192440';
const HIST_GRAD = 'https://www.history.com/articles/graduation-traditions-pomp-and-circumstance-cap-and-gown';
const TIME_ANNIV = 'https://time.com/4771179/history-anniversary-gifts-paper-silver-gold';
const HIST_PROM = 'https://www.history.com/articles/prom-invention-traditions';
const TC_VENICE = 'https://www.thecollector.com/history-venetian-carnival/';
const SI_CARPET = 'https://www.smithsonianmag.com/smithsonian-institution/what-is-the-origin-of-hollywoods-red-carpet-180949038/';
const PBS_LEAVES = 'https://www.pbs.org/newshour/science/why-do-leaves-change-color';
const NOAA_SNOW = 'https://www.noaa.gov/stories/how-do-snowflakes-form';
const PBS_SOLSTICE = 'https://www.pbs.org/newshour/science/what-to-know-about-summer-solstice-the-longest-day-of-the-year';

export const STORY_FACTS = {
  'holiday/newyear': [
    { about: ['noise'], text: 'Making a big racket at the new year is an old custom: firecrackers were set off to chase away evil spirits.', source: LS_NY },
    { about: ['resolution'], text: 'New Year promises are very old: the ancient Babylonians made vows to their king at a great spring festival.', source: LS_NY },
    { about: [], text: 'The famous ball drop in New York began when fireworks were banned, borrowing the time balls sailors once used to set their clocks.', source: LS_NY },
    { about: ['snack'], text: 'In the American South, black-eyed peas and greens are eaten for New Year because they are said to look like coins and money.', source: LS_NY },
    { about: ['snack'], text: 'In Mexico, many families eat a grape for each chime at midnight, hoping for a lucky year.', source: LS_NY },
    { about: [], text: 'In Scotland, the first guest through the door after midnight is the first-footer, who brings gifts such as coal and salt for luck.', source: LS_NY },
    { about: [], text: 'The old Scottish song sung at midnight was written down by the poet Robert Burns and set to a folk tune.', source: LS_NY },
    { about: [], text: 'In Spain, people eat a grape on each stroke of midnight, one for every month of the coming year.', source: NG_NY },
    { about: [], text: 'In Brazil, some people choose the color of their clothes for New Year to pick their luck, such as yellow for wealth and white for peace.', source: NG_NY },
    { about: ['call'], text: 'The tiny Pacific island of Kiritimati is among the very first places on Earth to welcome the new year.', source: NG_DATELINE },
    { about: ['call'], text: 'Because Samoa and American Samoa sit on either side of the date line, people there can count down to the new year on back-to-back days.', source: NG_NY },
  ],
  'holiday/christmas': [
    { about: ['decoration'], text: 'Decorated Christmas trees as we know them began in Germany in the 1500s.', source: HIST_XMAS },
    { about: ['decoration'], text: 'The very first Christmas tree lit with electric bulbs belonged to a business partner of the inventor Thomas Edison.', source: HIST_XMAS },
    { about: ['treat'], text: 'Germans are credited with the first candy-covered cookie houses, inspired in part by the fairy tale of Hansel and Gretel.', source: HIST_XMAS },
    { about: ['treat'], text: 'Leaving cookies and milk out for Santa caught on in America during the hard years of the Great Depression.', source: HIST_XMAS },
    { about: ['sweater'], text: 'Ugly sweater parties caught on in Vancouver, and soon people everywhere were hunting for the silliest holiday sweater they could find.', source: HIST_XMAS },
    { about: ['gift'], text: 'Christmas cards began in England, and a card company later sold the first folded card with its own envelope.', source: HIST_XMAS },
    { about: [], text: 'Advent calendars, with a little door to open on each day before Christmas, were first printed in Germany.', source: HIST_XMAS },
  ],
  'holiday/halloween': [
    { about: ['pumpkin'], text: 'The first jack-o\'-lanterns were carved in Ireland, and they were made from turnips, not pumpkins.', source: MF_HALLOWEEN },
    { about: ['costume'], text: 'At the old Celtic festival of Samhain, people wore disguises so wandering spirits would mistake them for fellow spirits and leave them alone.', source: MF_HALLOWEEN },
    { about: ['house', 'candy'], text: 'Trick-or-treating may come from Scottish guising, when people went door to door in disguise to collect treats.', source: MF_HALLOWEEN },
    { about: [], text: 'Bobbing for apples may trace back to a Roman game honoring Pomona, the goddess of fruit trees.', source: MF_HALLOWEEN },
  ],
  'holiday/thanksgiving': [
    { about: ['dish'], text: 'The harvest feast at Plymouth probably had deer and seafood on the table, with the Wampanoag bringing much of the food.', source: HIST_THANKS },
    { about: ['pie'], text: 'One early New England town put off its harvest feast for a week because there was no molasses for the pies.', source: HIST_THANKS },
    { about: ['thanks'], text: 'The writer Sarah Josepha Hale campaigned for decades to make Thanksgiving a national holiday and earned the nickname Mother of Thanksgiving.', source: HIST_THANKS },
    { about: [], text: 'Abraham Lincoln made Thanksgiving a yearly national holiday during the Civil War.', source: HIST_THANKS },
    { about: ['dish'], text: 'The Pilgrims had no sugar, so the sweet red berry relish on many tables today was not part of the first feast.', source: HIST_THANKS },
    { about: [], text: 'The giant balloons in the first Macy\'s parades were filled with oxygen, not helium.', source: HIST_THANKS },
  ],
  'holiday/july4': [
    { about: ['firework'], text: 'Fireworks were first made in ancient China, and they have been part of Independence Day from the very start.', source: PBS_JULY4 },
    { about: ['float', 'game'], text: 'John Adams wrote that the day should be celebrated with pomp and parade, shows, games, sports, bells and bonfires.', source: PBS_JULY4 },
    { about: [], text: 'John Adams thought the real Independence Day was the day Congress voted for independence, not the day the Declaration was adopted.', source: PBS_JULY4 },
    { about: [], text: 'Philadelphia threw the first birthday party for the new nation, and the custom spread across the country after the War of Independence was long over.', source: PBS_JULY4 },
  ],
  'holiday/valentines': [
    { about: ['card'], text: 'Esther Howland made lace-trimmed valentines in her family\'s stationery shop and grew them into a thriving business.', source: MF_VALENTINE },
    { about: ['choc'], text: 'Cadbury was among the first to sell chocolates in a heart-shaped box, and never patented the idea, so everyone copied it.', source: MF_VALENTINE },
    { about: ['song'], text: 'The poet Geoffrey Chaucer wrote one of the earliest poems linking Valentine\'s Day with romance.', source: MF_VALENTINE },
    { about: ['card'], text: 'Valentine\'s Day is one of the busiest days of the whole year for sending greeting cards.', source: MF_VALENTINE },
  ],
  'holiday/easter': [
    { about: ['egg', 'eggs'], text: 'People have decorated eggs as a sign of new life since at least the Middle Ages.', source: HIST_EASTER },
    { about: [], text: 'German settlers brought the tale of an egg-laying hare called the Osterhase to Pennsylvania.', source: HIST_EASTER },
    { about: ['basket'], text: 'Decorated baskets took the place of the little nests children once made for the Easter hare\'s deliveries.', source: HIST_EASTER },
    { about: ['spot'], text: 'Children have rolled eggs on the White House lawn on Easter Monday for well over a century.', source: HIST_EASTER },
    { about: [], text: 'The Easter parade in New York began when churchgoers strolled down Fifth Avenue in new spring outfits and hats.', source: HIST_EASTER },
  ],
  'holiday/hanukkah': [
    { about: ['dreidel'], text: 'The letters on a dreidel are the first letters of the words for "a great miracle happened there."', source: HIST_HANUKKAH },
    { about: ['dish'], text: 'Potato pancakes are fried in oil to remember the lamp oil that lasted far longer than anyone expected.', source: HIST_HANUKKAH },
    { about: ['game'], text: 'Chocolate coins wrapped in gold foil are often used as the stakes in a game of dreidel.', source: HIST_HANUKKAH },
    { about: ['night'], text: 'The menorah\'s extra branch holds the helper candle, which is used to light all the others.', source: HIST_HANUKKAH },
    { about: [], text: 'Many families set the menorah in a window so its lights can be seen from the street.', source: HIST_HANUKKAH },
    { about: ['gift'], text: 'Giving presents each night of Hanukkah is a newer custom that grew popular in America.', source: HIST_HANUKKAH },
  ],
  'holiday/diwali': [
    { about: [], text: 'The name Diwali comes from a Sanskrit word meaning a row of lights.', source: BRIT_DIWALI },
    { about: ['lamp', 'lit'], text: 'Families light rows of small clay lamps filled with oil to welcome Lakshmi, the goddess of good fortune.', source: BRIT_DIWALI },
    { about: ['rangoli'], text: 'Rangoli patterns are made on floors inside and outside the home with colored rice, sand or flower petals.', source: BRIT_DIWALI },
    { about: ['task'], text: 'Homes are cleaned from top to bottom for the festival, and doors and windows are left open to welcome good fortune.', source: BRIT_DIWALI },
    { about: [], text: 'In northern India, Diwali celebrates the homecoming of Rama after his victory over Ravana.', source: BRIT_DIWALI },
  ],
  'holiday/lunar': [
    { about: [], text: 'An old legend says the monster Nian was scared away by loud noises, bright lights and the color red.', source: BRIT_LUNAR },
    { about: ['envelopes'], text: 'Young people receive gifts of money tucked inside red envelopes.', source: BRIT_LUNAR },
    { about: ['lantern'], text: 'The celebration ends with the Lantern Festival, when lanterns glow in temples and nighttime parades.', source: BRIT_LUNAR },
    { about: ['wish'], text: 'Homes are swept clean before the new year to clear out any lingering bad luck.', source: BRIT_LUNAR },
    { about: [], text: 'A long dragon carried by many dancers winds through the streets as a sign of good fortune.', source: BRIT_LUNAR },
  ],
  'holiday/stpatricks': [
    { about: ['clovers'], text: 'The shamrock was sacred to the ancient Celts as a sign of spring coming back.', source: HIST_PATRICK },
    { about: ['dish'], text: 'Corned beef and cabbage became a St. Patrick\'s Day meal in America, where Irish immigrants used it in place of Irish bacon.', source: HIST_PATRICK },
    { about: ['hat'], text: 'The color first linked with St. Patrick was blue, not green.', source: HIST_PATRICK },
    { about: [], text: 'In old Irish tales, leprechauns were grumpy shoemakers who played tricks to guard their treasure.', source: HIST_PATRICK },
    { about: ['dance'], text: 'Traditional Irish music is played on instruments like the tin whistle, the pipes and a hand drum called the bodhran.', source: HIST_PATRICK },
  ],
  'holiday/kwanzaa': [
    { about: [], text: 'Kwanzaa takes its name from a Swahili phrase meaning first fruits.', source: HIST_KWANZAA },
    { about: ['display'], text: 'The Kwanzaa candleholder has a candle for each of the holiday\'s principles, with the black candle in the center lit first.', source: HIST_KWANZAA },
    { about: ['dish'], text: 'The karamu is a great feast shared near the end of the celebration.', source: HIST_KWANZAA },
    { about: [], text: 'Each night of Kwanzaa honors one of its principles, such as unity, purpose or creativity.', source: HIST_KWANZAA },
    { about: ['craft'], text: 'Kwanzaa gifts are chosen to encourage growth, learning and success.', source: HIST_KWANZAA },
    { about: ['display'], text: 'A woven mat called the mkeka stands for history and tradition and holds the holiday\'s symbols.', source: HIST_KWANZAA },
  ],
  // Holidays of many faiths (2026-12-25), each fact checked on its page that day.
  'holiday/eid': [
    { about: [], text: 'Eid al-Fitr is the festival of breaking the fast, and it marks the end of the holy month of Ramadan.', source: HIST_EID },
    { about: [], text: 'The date of the festival depends on sightings of the new crescent moon.', source: HIST_EID },
    { about: ['gift'], text: 'Families gather with friends and relatives, and children are often given games and gifts.', source: HIST_EID },
    { about: ['sweet'], text: 'Eid treats differ by country, from Turkish delight in Turkey to date-filled cookies in Iraq and honey cake in Yemen.', source: HIST_EID },
    { about: [], text: 'Before the holiday, many Muslims give to charity so that families in need can enjoy the celebration too.', source: HIST_EID },
    { about: [], text: 'People greet each other with "Eid Mubarak," which means have a blessed Eid.', source: HIST_EID },
  ],
  'holiday/eidadha': [
    { about: ['dish'], text: 'Eid al-Adha means the festival of sacrifice, and it is sometimes called the salty Eid because of its savory dishes.', source: TAD_ADHA },
    { about: [], text: 'The festival begins during the Hajj, the great pilgrimage to Mecca.', source: TAD_ADHA },
    { about: ['neighbor'], text: 'Meat from the festival is shared out, with a portion for the household, a portion for friends and a portion for people in need.', source: TAD_ADHA },
    { about: ['outfit'], text: 'Many people wear their finest clothes, often new ones, to the morning prayers at the mosque.', source: TAD_ADHA },
    { about: ['gift'], text: 'People greet each other with "Eid Mubarak" and may exchange small gifts.', source: TAD_ADHA },
    { about: [], text: 'The festival remembers Ibrahim, whose son was spared when a ram was provided in his place.', source: TAD_ADHA },
  ],
  'holiday/nowruz': [
    { about: [], text: 'Nowruz means new day, and the festival begins at the exact moment of the spring equinox.', source: HIST_NOWRUZ },
    { about: [], text: 'Nowruz is rooted in the ancient Zoroastrian faith and was celebrated in the old Persian city of Persepolis.', source: HIST_NOWRUZ },
    { about: ['chore'], text: 'Before the festival, families give their homes a big spring cleaning called khaneh tekani.', source: HIST_NOWRUZ },
    { about: ['haftsin'], text: 'The haft-sin table is set with special things whose names all begin with the Persian letter sin.', source: HIST_NOWRUZ },
    { about: [], text: 'At the end of the festival, many families picnic outdoors and toss their grain shoots into water to carry away the old year\'s troubles.', source: HIST_NOWRUZ },
    { about: [], text: 'The United Nations has set aside a day each spring as the International Day of Nowruz.', source: HIST_NOWRUZ },
  ],
  'holiday/holi': [
    { about: [], text: 'Holi welcomes spring and is celebrated at the full moon of the Hindu month of Phalguna.', source: HIST_HOLI },
    { about: ['color'], text: 'The colored powder thrown at Holi is called gulal, and each color carries its own meaning.', source: HIST_HOLI },
    { about: [], text: 'On the night before Holi, people light bonfires and sing and dance around them to let go of bad feelings.', source: HIST_HOLI },
    { about: [], text: 'The bonfires recall young Prahlad, who was kept safe from the flames, in a tale of good winning over evil.', source: HIST_HOLI },
    { about: ['sweet'], text: 'A favorite Holi treat is a sweet pastry filled with dried fruits and nuts, said to stand for plenty.', source: HIST_HOLI },
    { about: [], text: 'Holi is celebrated mainly in South Asia, and today it is enjoyed by people all around the world.', source: HIST_HOLI },
  ],
  'holiday/vaisakhi': [
    { about: [], text: 'Vaisakhi is a Punjabi harvest festival, and it also marks the founding of the Khalsa by Guru Gobind Singh.', source: RMC_VAISAKHI },
    { about: ['procession'], text: 'A Vaisakhi procession called a nagar kirtan is led by the Panj Pyare, with the Guru Granth Sahib carried on a float.', source: RMC_VAISAKHI },
    { about: ['seva', 'dish'], text: 'Food is served free to everyone in a community kitchen called the langar.', source: RMC_VAISAKHI },
    { about: ['color'], text: 'The traditional colors of Vaisakhi are yellow and orange.', source: RMC_VAISAKHI },
    { about: [], text: 'A sweet food called karah parshad, made of flour, sugar and ghee, is offered at the gurdwara.', source: RMC_VAISAKHI },
    { about: ['activity'], text: 'Displays of the Sikh martial art called gatka are part of many Vaisakhi celebrations.', source: RMC_VAISAKHI },
  ],
  'holiday/passover': [
    { about: [], text: 'Passover remembers the Israelites leaving slavery in Egypt, a story retold each year at the seder.', source: HIST_PASSOVER },
    { about: [], text: 'Matzah is eaten because the Israelites left in such a hurry that their bread had no time to rise.', source: HIST_PASSOVER },
    { about: ['plate'], text: 'A sweet mix of fruit and nuts on the seder plate stands for the mortar used by enslaved workers.', source: HIST_PASSOVER },
    { about: ['spot'], text: 'A piece of matzah is hidden early in the evening, and the young person who finds it gets a prize.', source: HIST_PASSOVER },
    { about: ['job'], text: 'The Haggadah, whose name means telling, is read aloud at the seder.', source: HIST_PASSOVER },
    { about: [], text: 'Before the holiday, families clear their homes of leavened foods such as bread.', source: HIST_PASSOVER },
  ],
  'holiday/vesak': [
    { about: [], text: 'Vesak honors the birth, enlightenment and passing of the Buddha, said to have fallen on the same day, many years apart.', source: LR_VESAK },
    { about: [], text: 'Vesak is usually held on the full moon of the month of Vesakha, which often falls in May.', source: LR_VESAK },
    { about: ['offering'], text: 'At the temple, visitors make offerings and sing hymns praising the Buddha, his teaching and the community.', source: LR_VESAK },
    { about: ['lantern', 'lit'], text: 'In South Korea and Indonesia, paper lanterns are lit and sent floating into the sky and onto the water.', source: LR_VESAK },
    { about: [], text: 'In Sri Lanka, huge light displays tell stories from the life of the Buddha.', source: LR_VESAK },
    { about: [], text: 'The United Nations decided to mark Vesak as a day of observance for the whole world.', source: LR_VESAK },
  ],
  'holiday/roshhashanah': [
    { about: [], text: 'Rosh Hashanah means head of the year, and it begins the Jewish new year.', source: HIST_RH },
    { about: [], text: 'The shofar is a trumpet made from a ram\'s horn, and it is sounded as a call to repentance.', source: HIST_RH },
    { about: ['food'], text: 'Apples dipped in honey are eaten in the hope that the new year will be sweet.', source: HIST_RH },
    { about: ['food', 'job'], text: 'The holiday bread is often baked round, perhaps to stand for the circle of life.', source: HIST_RH },
    { about: [], text: 'At a custom called tashlich, people toss bread into flowing water while saying prayers.', source: HIST_RH },
    { about: ['card', 'wish'], text: 'People greet each other with "L\'shana tovah," which means for a good year.', source: HIST_RH },
  ],
  'occasion/birthday': [
    { about: [], text: 'Glowing round cakes were once offered to Artemis, the Greek goddess of the moon, and birthday cakes may trace back to them.', source: NG_BIRTHDAY },
    { about: [], text: 'A German children\'s party called Kinderfest helped spread the custom of lighting up a birthday cake.', source: NG_BIRTHDAY },
    { about: [], text: 'Long ago, the little flames on a birthday cake were thought to protect a child from bad luck.', source: NG_BIRTHDAY },
  ],
  'occasion/wedding': [
    { about: [], text: 'White wedding dresses became fashionable after Queen Victoria wore white satin to her own wedding.', source: CL_WEDDING },
    { about: [], text: 'The bouquet toss may have begun as a way to distract guests who wanted a souvenir piece of the bride\'s dress.', source: CL_WEDDING },
    { about: ['present'], text: 'The rhyme about something old, something new, something borrowed and something blue comes from Victorian times.', source: CL_WEDDING },
  ],
  'occasion/graduation': [
    { about: [], text: 'Graduation gowns come from the robes medieval scholars wore, perhaps to keep warm in chilly stone halls.', source: HIST_GRAD },
    { about: [], text: 'Tossing caps in the air began when Naval Academy graduates threw their hats skyward, and the custom spread from there.', source: HIST_GRAD },
    { about: ['toast'], text: 'The march Pomp and Circumstance was first played at an American graduation at Yale, where its composer was being honored.', source: HIST_GRAD },
    { about: [], text: 'Diplomas are nicknamed sheepskins because the earliest ones were written on animal hide.', source: HIST_GRAD },
  ],
  'occasion/anniversary': [
    { about: ['present'], text: 'In old German custom, friends gave a silver wreath for a long marriage and a golden one for an even longer one.', source: TIME_ANNIV },
    { about: ['present'], text: 'An old farmer\'s almanac listed paper for the first anniversary, with silver and gold saved for the great milestones.', source: TIME_ANNIV },
    { about: [], text: 'The etiquette writer Emily Post thought big anniversary parties were not good form, except for golden weddings.', source: TIME_ANNIV },
  ],
  'occasion/prom': [
    { about: [], text: 'Prom is short for promenade, a word for a stately walk or a step in a ballroom dance.', source: HIST_PROM },
    { about: [], text: 'The first proms were college dances, and a student newspaper at Harvard mentioned a Junior Prom long ago.', source: HIST_PROM },
    { about: ['votes'], text: 'Crowning a prom king and queen became popular during what historians call the golden age of prom.', source: HIST_PROM },
  ],
  'occasion/masquerade': [
    { about: ['mask'], text: 'Venetian mask makers were so important that they had their very own guild.', source: TC_VENICE },
    { about: ['mask'], text: 'The bauta mask covered the whole face, letting anyone, rich or poor, speak freely at Carnival.', source: TC_VENICE },
    { about: ['secret', 'unmask'], text: 'Masks let Venetians keep their identities secret, which is why they were later banned to stop secret meetings.', source: TC_VENICE },
    { about: ['feathers'], text: 'Carnival masks were made of leather, porcelain or papier-mache and trimmed with jewels, feathers and lace.', source: TC_VENICE },
  ],
  'occasion/gala': [
    { about: ['carpet'], text: 'The oldest known red carpet is in the ancient Greek play Agamemnon, where a crimson path is laid out for a returning king.', source: SI_CARPET },
    { about: ['carpet'], text: 'A railroad once rolled out plush crimson carpets for its passengers, which gave us the phrase red carpet treatment.', source: SI_CARPET },
    { about: ['carpet', 'award'], text: 'The red carpet became a big part of the Academy Awards once the show was broadcast in color.', source: SI_CARPET },
  ],
  'seasons/fall': [
    { about: ['tree', 'leaves'], text: 'Leaves turn yellow and orange when their green chlorophyll fades and the colors hidden underneath all along finally show.', source: PBS_LEAVES },
    { about: ['tree', 'leaves'], text: 'Red and purple leaves get their color from pigments the tree makes in autumn from sugars in the leaf.', source: PBS_LEAVES },
    { about: [], text: 'A wet growing season followed by dry, sunny days and cool nights gives the brightest autumn colors.', source: PBS_LEAVES },
    { about: [], text: 'On the autumn equinox, day and night are nearly the same length.', source: PBS_SOLSTICE },
  ],
  'seasons/winter': [
    { about: ['snowman'], text: 'Every snowflake starts as a tiny drop of water freezing onto a speck of dust or pollen high in the sky.', source: NOAA_SNOW },
    { about: ['snowman'], text: 'Every snowflake is different, because each one takes its own path through the clouds.', source: NOAA_SNOW },
    { about: [], text: 'The winter solstice brings the shortest day and the longest night of the year north of the equator.', source: PBS_SOLSTICE },
  ],
  'seasons/spring': [
    { about: [], text: 'The word equinox comes from Latin words meaning equal night, since day and night are about the same length.', source: PBS_SOLSTICE },
    { about: [], text: 'On the spring equinox, the sun shines straight down on the equator at noon.', source: PBS_SOLSTICE },
  ],
  'seasons/summer': [
    { about: [], text: 'The summer solstice is the longest day of the year north of the equator.', source: PBS_SOLSTICE },
    { about: [], text: 'The word solstice comes from Latin words for sun and stop, because the sun seems to pause at its highest point.', source: PBS_SOLSTICE },
    { about: [], text: 'Stonehenge was built to line up with the sun at the solstices.', source: PBS_SOLSTICE },
  ],
};

const NUMBER_WORDS = /\b(\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|hundred|thousand|both|pair|trio|dozen)\b/i;
export const countWords = (t) => t.split(/\s+/).filter(Boolean).length;
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const factMentions = (text, word) => new RegExp(`(^|[^\\w'-])${escRe(word)}(?=$|'s\\b|s\\b|[^\\w'-])`, 'i').test(text);

// Rule check for one fact. `labels` are every grid item and cast name of its
// topic; `cats` its category ids. Returns problems (empty: it follows the rules).
export function checkFact(fact, { labels = [], cats = [] } = {}) {
  const out = [];
  if (!fact || typeof fact.text !== 'string') return ['a fact has no text'];
  const t = fact.text.trim();
  const w = countWords(t);
  if (w < 8 || w > 35) out.push(`"${t.slice(0, 40)}" has ${w} words (8 to 35)`);
  if (NUMBER_WORDS.test(t)) out.push(`"${t.slice(0, 40)}" uses a number, which could be mistaken for a clue`);
  if (/[{}<>]/.test(t)) out.push(`"${t.slice(0, 40)}" has a fill-in or markup`);
  if (!/^[A-Z"]/.test(t) || !/[.!?]"?$/.test(t)) out.push(`"${t.slice(0, 40)}" is not a full sentence`);
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//i.test(fact.source || '')) out.push(`"${t.slice(0, 40)}" has no source page`);
  for (const a of fact.about || []) if (!cats.includes(a)) out.push(`"${t.slice(0, 40)}" is about "${a}", which the topic does not have`);
  for (const l of labels) if (l && l.length > 2 && factMentions(t, l)) out.push(`"${t.slice(0, 40)}" names "${l}", a grid item or cast name`);
  return out;
}

// The fact for one puzzle's story, or null. Prefers facts about the puzzle's own
// categories; skips any fact that names something in this grid. Chosen from a
// hash of the seed, so it never uses the puzzle's random numbers (the puzzle,
// its clues and its story parts stay exactly as they were).
export function factFor(key, { cats = [], labels = [], seed = '' } = {}) {
  const list = STORY_FACTS[key];
  if (!list || !list.length) return null;
  const clean = list.filter((f) => !labels.some((l) => l && l.length > 2 && factMentions(f.text, l)));
  const matching = clean.filter((f) => (f.about || []).some((a) => cats.includes(a)));
  const pool = matching.length ? matching : clean.filter((f) => !(f.about || []).length);
  if (!pool.length) return null;
  let h = 2166136261;
  for (const ch of `${key}|${seed}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return pool[h % pool.length];
}
