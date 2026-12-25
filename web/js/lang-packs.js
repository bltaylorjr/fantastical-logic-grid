// What the clue writer (clue-lang.js) knows about each starter language: the
// words it checks a translation for, so a clue that comes back with its
// meaning changed is never shown. Machine translators are known to drop or
// add "not" (Hossain et al., "Revisiting Negation in Neural Machine
// Translation", TACL 2021), mix up "either/or" and "if/then", and swap
// "younger" for "older"; every one of those would make a logic puzzle wrong.
//
// Per language:
//   anchors   the subject a translation of "The man / The woman / The person
//             ... ." starts with (for Arabic, anywhere), removed to leave the
//             rest of the sentence ("was in the library") for "Ada: ...".
//   person    a word that must be in "the person who ..." once translated.
//   neg       negation words: present exactly when the English has one.
//   cond      "if" words (if/then clues), or "or" words (either/or clues),
//   other     "the other" words (one ... the other clues).
//   key       how "1 = Ada" style keys join, and how a sentence ends.
//   eitherNames  "the person who ... is either Ada or Bo", written by hand.
//   offer, yes   the website's "View in this language?" question and its Yes.
// The Latin-script lists use \b; other scripts use letter look-arounds (L).
const L = (src) => `(?<![\\p{L}\\p{M}])(?:${src})(?![\\p{L}\\p{M}])`;
const re = (src, flags = 'giu') => new RegExp(src, flags);

export const PACKS = {
  es: {
    name: 'Español',
    offer: '¿Ver el sitio en español?', yes: 'Sí',
    anchors: { m: re('^\\s*el hombre\\b'), f: re('^\\s*la mujer\\b'), p: re('^\\s*la persona\\b') },
    person: re('persona'),
    neg: re(L('no|ni|nunca|ningun[oa]?|ningún|nadie|tampoco')),
    cond: re(L('si')), or: re(L('o|u|bien')), other: re('otr[oa]'),
    join: '; ', stop: '.', colon: ': ',
    eitherNames: (s, a, b) => `${s} es ${a} o ${b}.`,
  },
  pt: {
    name: 'Português (Brasil)',
    offer: 'Ver o site em português?', yes: 'Sim',
    anchors: { m: re('^\\s*o homem\\b'), f: re('^\\s*a mulher\\b'), p: re('^\\s*a pessoa\\b') },
    person: re('pessoa'),
    neg: re(L('não|nem|nunca|nenhum[a]?|ninguém')),
    cond: re(L('se|caso')), or: re(L('ou')), other: re('outr[oa]'),
    join: '; ', stop: '.', colon: ': ',
    eitherNames: (s, a, b) => `${s} é ${a} ou ${b}.`,
  },
  fr: {
    name: 'Français',
    offer: 'Voir le site en français ?', yes: 'Oui',
    anchors: { m: re("^\\s*l['’]homme\\b"), f: re('^\\s*la femme\\b'), p: re('^\\s*la personne\\b') },
    person: re('personne'),
    neg: re(`${L('ne|ni|jamais|aucun[e]?|nul(?:le)?')}|(?<![\\p{L}])n['’]`),
    cond: re(`${L('si')}|(?<![\\p{L}])s['’]`), or: re(L('ou|soit')), other: re('autre'),
    join: ' ; ', stop: '.', colon: ' : ',
    eitherNames: (s, a, b) => `${s} est ${a} ou ${b}.`,
  },
  de: {
    name: 'Deutsch',
    offer: 'Die Seite auf Deutsch anzeigen?', yes: 'Ja',
    anchors: { m: re('^\\s*der mann\\b'), f: re('^\\s*die frau\\b'), p: re('^\\s*die person\\b') },
    person: re('person'),
    neg: re(L('nicht|kein(?:e[mnrs]?)?|nie|niemals|weder')),
    cond: re(L('wenn|falls')), or: re(L('oder|entweder')), other: re('ander'),
    join: '; ', stop: '.', colon: ': ',
    eitherNames: (s, a, b) => `${s} ist entweder ${a} oder ${b}.`,
  },
  ru: {
    name: 'Русский',
    offer: 'Показать сайт на русском?', yes: 'Да',
    anchors: { m: re(`^\\s*${L('мужчина')}`), f: re(`^\\s*${L('женщина')}`), p: re(`^\\s*${L('человек')}`) },
    person: re('человек|тот,? кто|та,? кто'),
    neg: re(L('не|ни|нет|никто|никогда|ничего')),
    cond: re(L('если|когда')), or: re(L('или|либо')), other: re('друг'),
    join: '; ', stop: '.', colon: ': ',
    eitherNames: (s, a, b) => `${s} — это либо ${a}, либо ${b}.`,
  },
  tr: {
    name: 'Türkçe',
    offer: 'Siteyi Türkçe görüntülemek ister misiniz?', yes: 'Evet',
    anchors: { m: re(`^\\s*${L('adam|erkek')}`), f: re(`^\\s*${L('kadın')}`), p: re(`^\\s*${L('kişi')}`) },
    person: re('kişi'),
    // Turkish says "not" with a suffix (-ma/-me: içmedi, değildi).
    neg: re(`${L('değil\\p{L}*|yok\\p{L}*|hiç')}|\\p{L}+m[ae](?:d[ıi]|z|y|m[ıi]ş|s[ıi]n)\\p{L}*`),
    cond: re(`${L('eğer|ise')}|\\p{L}+(?:ys[ae]|s[ae])(?![\\p{L}])`), or: re(L('ya|ya da|veya|yahut|yoksa')), other: re('diğer|öbür|öteki'),
    join: '; ', stop: '.', colon: ': ',
    eitherNames: (s, a, b) => `${s} ya ${a} ya da ${b}.`,
  },
  id: {
    name: 'Bahasa Indonesia',
    offer: 'Lihat situs dalam Bahasa Indonesia?', yes: 'Ya',
    anchors: { m: re('^\\s*(?:pria|laki-laki|lelaki)(?: itu)?\\b'), f: re('^\\s*(?:wanita|perempuan)(?: itu)?\\b'), p: re('^\\s*orang(?: itu| tersebut)?\\b') },
    person: re('orang'),
    neg: re(L('tidak|bukan|tak|belum|tanpa')),
    cond: re(L('jika|kalau|apabila|bila|jikalau')), or: re(L('atau')), other: re(L('lain|lainnya|yang satunya')),
    join: '; ', stop: '.', colon: ': ',
    eitherNames: (s, a, b) => `${s} adalah ${a} atau ${b}.`,
  },
  hi: {
    name: 'हिन्दी',
    offer: 'साइट हिन्दी में देखें?', yes: 'हाँ',
    anchors: {
      m: re(`^\\s*(?:वह |उस )?${L('आदमी|पुरुष')}(?: ने)?`),
      f: re(`^\\s*(?:वह |उस )?${L('महिला|औरत|स्त्री')}(?: ने)?`),
      p: re(`^\\s*(?:वह |उस )?${L('व्यक्ति')}(?: ने)?`),
    },
    person: re('व्यक्ति|जो|जिस'),
    neg: re(L('नहीं|न|ना|मत')),
    cond: re(L('अगर|यदि|तो')), or: re(L('या|अथवा|याफिर')), other: re('दूसर'),
    join: '; ', stop: '।', colon: ': ',
    eitherNames: (s, a, b) => `${s} या तो ${a} है या ${b}।`,
  },
  ar: {
    name: 'العربية',
    offer: 'عرض الموقع بالعربية؟', yes: 'نعم',
    // Arabic puts the verb first ("كان الرجل في المكتبة"), so the subject can
    // be anywhere; taking it out leaves a correct sentence.
    anchors: { m: re(L('الرجل|رجل')), f: re(L('المرأة|امرأة|السيدة')), p: re(L('الشخص|شخص')) },
    person: re('الشخص|شخص|الذي|التي|من'),
    neg: re(L('لا|لم|لن|ليس|ليست|ولا|ولم|غير|ما')),
    cond: re(L('إذا|اذا|لو|إن|فإن')), or: re(L('أو|او|إما|وإما')), other: re('الآخر|الأخرى|آخر|أخرى'),
    join: '؛ ', stop: '.', colon: ': ',
    eitherNames: (s, a, b) => `${s} هو إما ${a} أو ${b}.`,
  },
  zh: {
    name: '简体中文',
    offer: '用简体中文浏览本网站？', yes: '是',
    anchors: { m: re('^\\s*(?:那个|这个|该|那位|这位)?(?:男人|男子|男士)'), f: re('^\\s*(?:那个|这个|该|那位|这位)?(?:女人|女子|女士)'), p: re('^\\s*(?:那个|这个|该|那位|这位)?人') },
    person: re('人'),
    neg: re('不|没|沒|未|非|无|別|别'),
    cond: re('如果|若|假如|要是|倘若'), or: re('或|还是|要么'), other: re('另'),
    join: '；', stop: '。', colon: '：',
    eitherNames: (s, a, b) => `${s}要么是${a}，要么是${b}。`,
  },
  ja: {
    name: '日本語',
    offer: 'このサイトを日本語で表示しますか？', yes: 'はい',
    anchors: { m: re('^\\s*(?:その|この)?(?:男性|男)(?:は|が)'), f: re('^\\s*(?:その|この)?(?:女性|女)(?:は|が)'), p: re('^\\s*(?:その|この)?(?:人物|人)(?:は|が)') },
    person: re('人'),
    neg: re('ない|なかった|ません|ず|ではな|じゃな|なく'),
    cond: re('なら|ば|たら|とすれば|場合'), or: re('か|または|あるいは|もしくは'), other: re('もう一方|もう一人|他方|もう片方|残り|他の'),
    join: '；', stop: '。', colon: '：',
    eitherNames: (s, a, b) => `${s}は${a}か${b}のどちらかです。`,
  },
};

// The website's 12 starter languages, in the menu's order. English is the
// game's own language; the others get the checked clue writer.
export const STARTER = ['en-US', 'es', 'pt', 'fr', 'de', 'hi', 'ar', 'zh', 'ja', 'id', 'tr', 'ru'];
export const hasPack = (code) => Object.prototype.hasOwnProperty.call(PACKS, code);
