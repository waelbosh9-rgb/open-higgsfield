// The first steps on every instrument: very small lessons. Each sentence has its own few notes, so you hear it, read it and play it at once.
// They join the courses in lessons.js, courses.js and oud.js. The five levels of every course are set at the end of this file.
{
const {N, TXT} = COURSEKIT, bars = s => s.trim().replace(/ \/ /g, ' | ');
const mk = (inst, src, name, bpm) => { src = src.trim(); if (src === 'board') return {k:'board', inst}; if (src[0] === '@' && !src.includes('*')) return {k:'chords', v:src.slice(1).split(',')}; if (inst !== 'piano') return {k:'tab', inst, name, bpm, src:bars(src)}; const [r, l = ''] = src.split('&'); return {k:'keys', inst, name, bpm, r:bars(r), l:bars(l)}; };
/* One lesson: "after | id | minutes | tempo", W the notes for each sentence (; between them, / is a bar line, & the left hand), P the name of the last piece,
   T title, G goal, S sentence, X mistake, Q question, A right and wrong answers, Y why, W2 why it matters, H if it is hard, R ready when. */
const add = (inst, text) => { for (const block of text.trim().split('\n# ')) {
  const [head, ...rows] = block.replace(/^# /, '').split('\n'), [after, id, m, bpm] = head.split('|').map(x => x.trim()), f = {}; for (const r of rows) { const i = r.indexOf(' '), k = r.slice(0, i); (f[k] ||= []).push(r.slice(i + 1)); }
  const tr = k => (f[k] || []).map(x => { const p = x.split('|').map(y => y.trim()); if (p.length !== 3) throw Error(`${id} ${k}: ${x}`); return p; }), name = N(...tr('P')[0]), step = N('Your turn', 'À toi', 'دورك'), ps = f.W[0].split(';'), at = i => { const one = k => tr(k)[0][i], all = k => tr(k).map(x => x[i]); return [one('T'), one('G'), all('S'), one('X'), [one('Q'), all('A'), one('Y')], one('M'), one('H'), all('R')]; };
  const [en, fr, ar] = [0, 1, 2].map(at), unit = COURSES[inst].find(u => u.l.some(l => l.id === after)), w = ps.map((p, i) => i === ps.length - 1 ? mk(inst, p, name, +bpm) : {...mk(inst, p, step, 60), mini: true});
  if (ps.length !== en[2].length) throw Error(`${id}: ${ps.length} pieces for ${en[2].length} sentences`);
  unit.l.splice(unit.l.findIndex(l => l.id === after) + 1, 0, {id, m:+m, w, unit, t:en[0], g:en[1], s:en[2], x:en[3], q:en[4]}); GUIDE[id] = [en[5], en[6], en[7], ps.map((_, i) => i).join('')]; TXT.fr[id] = fr; TXT.ar[id] = ar;
} };

add('guitar', `
# tune|g-one|5|60
W 1:0*1 1:0*1 1:0*1 1:0*1 ; 1:0*4 ; 2:0*1 2:0*1 2:0*1 2:0*1 ; 1:0*1 1:0*1 2:0*1 2:0*1 / 1:0*2 2:0*2
P Two open strings|Deux cordes à vide|وتران مفتوحان
T One string, one sound|Une corde, un son|وتر واحد وصوت واحد
G Make one string sing.|Faire chanter une corde.|اجعل وترًا واحدًا يغني.
S Your left hand rests. With the pick, push gently down through string 1, the thinnest one. Play it four times.|La main gauche se repose. Avec le médiator, traverse doucement la corde 1, la plus fine. Joue-la quatre fois.|يدك اليسرى ترتاح. ادفع الريشة برفق إلى الأسفل عبر الوتر 1، وهو الأرفع. اعزفه أربع مرات.
S Now play it once and do nothing more. Let it ring until it is almost gone.|Joue-la une fois et ne fais plus rien. Laisse sonner jusqu'à la fin.|اعزفه الآن مرة واحدة ولا تفعل شيئًا بعدها. دعه يرن حتى يكاد يختفي.
S Move up to string 2, the next one. The same small movement, the same soft sound.|Passe à la corde 2, juste à côté. Le même petit geste, le même son doux.|انتقل إلى الوتر 2 المجاور. الحركة الصغيرة نفسها والصوت الناعم نفسه.
S Join them: two times string 1, two times string 2. Look at the strings only if you need to.|Relie les deux : deux fois la corde 1, deux fois la corde 2. Ne regarde les cordes que si nécessaire.|اجمع بينهما: مرتان على الوتر 1 ومرتان على الوتر 2. لا تنظر إلى الأوتار إلا عند الحاجة.
X Hitting hard. The pick only has to pass through the string.|Frapper fort. Le médiator doit juste traverser la corde.|الضرب بقوة. يكفي أن تمر الريشة عبر الوتر.
Q Where is string 1?|Où est la corde 1 ?|أين الوتر 1؟
A It is the thinnest string|C'est la corde la plus fine|هو أرفع وتر
A It is the thickest string|C'est la corde la plus grosse|هو أغلظ وتر
A It is in the middle|Elle est au milieu|هو في الوسط
Y Strings are counted from the thinnest to the thickest.|On compte les cordes de la plus fine à la plus grosse.|تُعد الأوتار من الأرفع إلى الأغلظ.
M A soft, clear sound comes first. Everything else is built on it.|Un son doux et clair vient en premier. Tout le reste s'appuie dessus.|الصوت الناعم الواضح يأتي أولًا، وكل شيء آخر يُبنى عليه.
H Put the pick away and use your thumb.|Pose le médiator et utilise le pouce.|ضع الريشة جانبًا واستعمل إبهامك.
R I can play string 1 without touching string 2|Je joue la corde 1 sans toucher la corde 2|أعزف الوتر 1 من دون أن ألمس الوتر 2
R The sound is soft and clear|Le son est doux et clair|الصوت ناعم وواضح
# g-one|g-count|6|60
W 1:0*1 1:0*1 1:0*1 1:0*1 / 1:0*1 1:0*1 1:0*1 1:0*1 ; 1:0*2 1:0*2 / 1:0*2 1:0*2 ; 1:0*1 r*1 1:0*1 r*1 ; 2:0*1 2:0*1 1:0*2 / 2:0*1 2:0*1 1:0*2
P Short and long|Court et long|قصير وطويل
T Count to four|Compte jusqu'à quatre|عدّ إلى أربعة
G Play in time by counting aloud.|Jouer en rythme en comptant à voix haute.|اعزف مع الإيقاع وأنت تعد بصوت عالٍ.
S Music walks in steps called beats. Say one, two, three, four, and play string 1 on every number.|La musique avance par pas qu'on appelle temps. Dis un, deux, trois, quatre et joue la corde 1 sur chaque chiffre.|تمشي الموسيقى بخطوات تسمى ضربات. قل واحد، اثنان، ثلاثة، أربعة، واعزف الوتر 1 مع كل رقم.
S A long note lasts two beats. Play on one and on three, but keep counting all four.|Une note longue dure deux temps. Joue sur un et sur trois, mais continue à compter les quatre.|النغمة الطويلة تدوم ضربتين. اعزف على واحد وعلى ثلاثة، لكن استمر في عد الأربعة.
S Silence is music too. Play on one, then touch the string on two to stop it. Again on three and four.|Le silence est aussi de la musique. Joue sur un, puis touche la corde sur deux pour l'arrêter. Pareil sur trois et quatre.|الصمت موسيقى أيضًا. اعزف على واحد ثم المس الوتر على اثنين لتوقفه. وكرر ذلك على ثلاثة وأربعة.
S Now mix them: short, short, long. String 2 twice, then string 1 for two beats.|Maintenant mélange : court, court, long. La corde 2 deux fois, puis la corde 1 pendant deux temps.|امزج الآن: قصير، قصير، طويل. الوتر 2 مرتين ثم الوتر 1 لمدة ضربتين.
X Counting faster in the easy places. Let your foot lead the count.|Compter plus vite quand c'est facile. Laisse ton pied mener le compte.|تسريع العد في المواضع السهلة. دع قدمك تقود العد.
Q How many beats are in one bar here?|Combien de temps y a-t-il dans une mesure ici ?|كم ضربة في المازورة هنا؟
A Four|Quatre|أربع
A Two|Deux|اثنتان
A Six|Six|ست
Y You count one, two, three, four, and then begin again.|On compte un, deux, trois, quatre, puis on recommence.|تعد واحد، اثنان، ثلاثة، أربعة ثم تبدأ من جديد.
M A simple note in time sounds better than a hard one at the wrong moment.|Une note simple en rythme sonne mieux qu'une note difficile au mauvais moment.|نغمة بسيطة في وقتها أجمل من نغمة صعبة في غير وقتها.
H Put the guitar down and clap it first.|Pose la guitare et tape d'abord dans les mains.|ضع الجيتار وصفّق الإيقاع أولًا.
R I count aloud while I play|Je compte à voix haute en jouant|أعد بصوت عالٍ وأنا أعزف
R My long notes last two full beats|Mes notes longues durent deux temps entiers|نغماتي الطويلة تدوم ضربتين كاملتين
# six|g-low|8|66
W 3:0*1 3:0*1 3:0*2 ; 3:2*1 3:2*1 3:2*2 ; 3:0*1 3:2*1 2:0*2 ; 2:0*1 3:2*1 3:0*1 3:2*1 / 2:0*1 2:0*1 2:0*2 ; 2:0*1 3:2*1 3:0*1 3:2*1 / 2:0*1 2:0*1 2:0*2 / 3:2*1 3:2*1 3:2*2 / 2:0*1 2:3*1 2:3*2 / 2:0*1 3:2*1 3:0*1 3:2*1 / 2:0*1 2:0*1 2:0*1 2:0*1 / 3:2*1 3:2*1 2:0*1 3:2*1 / 3:0*4
P Mary Had a Little Lamb|Mary Had a Little Lamb|كان لماري حمل صغير
T Your first little song|Ta première petite chanson|أغنيتك الصغيرة الأولى
G Play a whole song with four notes.|Jouer une chanson entière avec quatre notes.|اعزف أغنية كاملة بأربع نغمات.
S String 3 open is the note G. Play it softly three times.|La corde 3 à vide est la note G. Joue-la doucement trois fois.|الوتر 3 المفتوح هو نغمة G. اعزفها برفق ثلاث مرات.
S Put your middle finger on string 3, fret 2. This is A. Press close behind the fret.|Pose le majeur sur la corde 3, case 2. C'est A. Appuie juste derrière la frette.|ضع إصبعك الوسطى على الوتر 3 عند الفريت 2. هذه A. اضغط خلف الفريت مباشرة.
S Climb: G, A, then string 2 open, which is B. Three notes, like three stairs.|Monte : G, A, puis la corde 2 à vide, qui est B. Trois notes, comme trois marches.|اصعد: G ثم A ثم الوتر 2 المفتوح وهو B. ثلاث نغمات كأنها ثلاث درجات.
S The song begins at the top stair and comes down: B, A, G, A, then B three times.|La chanson commence sur la marche du haut et descend : B, A, G, A, puis B trois fois.|تبدأ الأغنية من الدرجة العليا وتنزل: B ثم A ثم G ثم A ثم B ثلاث مرات.
S Here is the whole song. There is one new place: D, on string 2, fret 3. You know it already.|Voici toute la chanson. Un seul nouvel endroit : D, corde 2, case 3. Tu la connais déjà.|هذه الأغنية كاملة. فيها موضع جديد واحد: D على الوتر 2 عند الفريت 3، وأنت تعرفها.
X Starting again after every mistake. Go on to the end, then repeat the hard bar alone.|Recommencer après chaque erreur. Va jusqu'au bout, puis répète seulement la mesure difficile.|البدء من جديد بعد كل خطأ. أكمل إلى النهاية ثم كرر المازورة الصعبة وحدها.
Q Which finger plays string 3, fret 2?|Quel doigt joue la corde 3, case 2 ?|أي إصبع يعزف الوتر 3 عند الفريت 2؟
A The middle finger|Le majeur|الوسطى
A The thumb|Le pouce|الإبهام
A The little finger|L'auriculaire|الخنصر
Y One finger for each fret: the middle finger looks after fret 2.|Un doigt par case : le majeur s'occupe de la case 2.|إصبع لكل فريت: الوسطى مسؤولة عن الفريت 2.
M You are playing a real song now. Play it for someone today.|Tu joues maintenant une vraie chanson. Joue-la à quelqu'un aujourd'hui.|أنت تعزف الآن أغنية حقيقية. اعزفها لشخص ما اليوم.
H Learn only the first two bars today and the rest tomorrow.|Apprends seulement les deux premières mesures aujourd'hui, et le reste demain.|تعلم أول مازورتين فقط اليوم والباقي غدًا.
R I can play the song to the end|Je peux jouer la chanson jusqu'au bout|أستطيع عزف الأغنية حتى النهاية
R I can sing it while I play|Je peux la chanter en jouant|أستطيع أن أغنيها وأنا أعزف
# em-am|g-c|8|60
W @Am ; @C ; @Am,C ; @Am*1 @Am*1 @Am*1 @Am*1 / @C*1 @C*1 @C*1 @C*1 / @Am*4 / @C*4
P From Am to C|De Am à C|من Am إلى C
T The C chord, one finger away|L'accord de C, à un doigt près|كورد C على بُعد إصبع
G Turn Am into C by moving one finger.|Changer Am en C en bougeant un seul doigt.|حوّل Am إلى C بتحريك إصبع واحد.
S Begin with Am, which you know. Look at your ring finger: it is the only one that will move.|Commence par Am, que tu connais. Regarde ton annulaire : c'est le seul qui va bouger.|ابدأ بكورد Am الذي تعرفه. انظر إلى إصبعك البنصر، فهو الوحيد الذي سيتحرك.
S Keep the other two fingers down. Move the ring finger to string 5, fret 3. That is C.|Garde les deux autres doigts en place. Déplace l'annulaire sur la corde 5, case 3. C'est C.|أبقِ الإصبعين الآخرين مكانهما. انقل البنصر إلى الوتر 5 عند الفريت 3. هذا هو C.
S Go back and forth without strumming. Only the ring finger travels.|Fais l'aller-retour sans gratter. Seul l'annulaire voyage.|انتقل ذهابًا وإيابًا من دون ضرب الأوتار. البنصر وحده يتحرك.
S Now with the beat: four strums on Am, four on C. Start each strum from string 5.|Maintenant avec le rythme : quatre coups sur Am, quatre sur C. Commence chaque coup à la corde 5.|الآن مع الإيقاع: أربع ضربات على Am وأربع على C. ابدأ كل ضربة من الوتر 5.
X Lifting the whole hand. Two fingers can stay where they are.|Lever toute la main. Deux doigts peuvent rester en place.|رفع اليد كلها. يمكن لإصبعين أن يبقيا مكانهما.
Q Which finger moves from Am to C?|Quel doigt bouge de Am à C ?|أي إصبع يتحرك من Am إلى C؟
A The ring finger|L'annulaire|البنصر
A The index finger|L'index|السبابة
A All of them|Tous|كلها
Y Index and middle finger play the same notes in both chords.|L'index et le majeur jouent les mêmes notes dans les deux accords.|السبابة والوسطى تعزفان النغمتين نفسيهما في الكوردين.
M Small movements are the secret of fast changes.|Les petits gestes sont le secret des changements rapides.|الحركات الصغيرة سر التغيير السريع.
H Leave out string 1 until C rings well.|Laisse la corde 1 de côté jusqu'à ce que C sonne bien.|اترك الوتر 1 حتى يرن C جيدًا.
R C rings on five strings|C sonne sur cinq cordes|يرن C على خمسة أوتار
R Two fingers stay down when I change|Deux doigts restent en place quand je change|يبقى إصبعان مكانهما عند التغيير
# g-c|g-g|8|60
W @G ; @D ; @G,D ; @G*1 @G*1 @G*1 @G*1 / @D*1 @D*1 @D*1 @D*1 / @G*4 / @D*4
P From G to D|De G à D|من G إلى D
T G and D, slowly|G et D, lentement|G وD ببطء
G Build two big chords, one finger after the other.|Construire deux grands accords, un doigt après l'autre.|ابنِ كوردين كبيرين إصبعًا بعد إصبع.
S G uses all six strings. Follow the picture and place one finger at a time.|G utilise les six cordes. Suis l'image et pose un doigt à la fois.|يستعمل G الأوتار الستة. اتبع الصورة وضع إصبعًا واحدًا في كل مرة.
S D is a small triangle on the three thin strings. Strum it from string 4.|D est un petit triangle sur les trois cordes fines. Gratte-le à partir de la corde 4.|D مثلث صغير على الأوتار الثلاثة الرفيعة. اضربه من الوتر 4.
S Change between them without a beat. Take all the time you need and land gently.|Passe de l'un à l'autre sans rythme. Prends tout ton temps et pose les doigts doucement.|انتقل بينهما من دون إيقاع. خذ وقتك وضع أصابعك بهدوء.
S Now four slow strums for each chord. Lift your fingers a little early, on beat four.|Maintenant quatre coups lents par accord. Lève les doigts un peu en avance, sur le temps quatre.|الآن أربع ضربات بطيئة لكل كورد. ارفع أصابعك مبكرًا قليلًا عند الضربة الرابعة.
X Strumming the two thick strings with D. Aim for string 4.|Gratter les deux grosses cordes avec D. Vise la corde 4.|ضرب الوترين الغليظين مع D. صوّب نحو الوتر 4.
Q From which string do you strum D?|À partir de quelle corde gratte-t-on D ?|من أي وتر تضرب D؟
A String 4|La corde 4|الوتر 4
A String 6|La corde 6|الوتر 6
A String 1|La corde 1|الوتر 1
Y The open string 4 is the note D, the home of the chord.|La corde 4 à vide est la note D, la maison de l'accord.|الوتر 4 المفتوح هو نغمة D، بيت الكورد.
M With G, C and D you can already play hundreds of songs.|Avec G, C et D, tu peux déjà jouer des centaines de chansons.|مع G وC وD يمكنك أن تعزف مئات الأغاني.
H Use the small one-finger G until the big one is easy.|Utilise le petit G à un doigt jusqu'à ce que le grand soit facile.|استعمل G الصغير بإصبع واحد حتى يسهل الكبير.
R Every string of G rings|Chaque corde de G sonne|كل أوتار G ترن
R I change to D without stopping the beat|Je passe à D sans arrêter le rythme|أنتقل إلى D من دون أن يتوقف الإيقاع
`);

add('bass', `
# b-hold|b-one|5|60
W 4:0*4 ; 4:0*1 4:0*1 4:0*1 4:0*1 ; 4:0*2 4:0*2 ; 4:0*1 4:0*1 3:0*1 3:0*1 / 4:0*2 3:0*2
P Two low strings|Deux cordes graves|وتران غليظان
T One deep note|Une note grave|نغمة عميقة واحدة
G Make one string sound deep and round.|Faire sonner une corde, grave et ronde.|أخرج من وتر واحد صوتًا عميقًا ومستديرًا.
S Rest your right thumb on the pickup, the black bar under the strings. Pull string 4, the thickest, with your index finger. Listen to it.|Pose le pouce droit sur le micro, la barre noire sous les cordes. Tire la corde 4, la plus grosse, avec l'index. Écoute.|ضع إبهامك الأيمن على اللاقط، وهو القطعة السوداء تحت الأوتار. اسحب الوتر 4، وهو الأغلظ، بسبابتك واستمع.
S Play it four times. After each note the finger falls and rests. Do not pull the string up.|Joue-la quatre fois. Après chaque note, le doigt tombe et se repose. Ne tire pas la corde vers le haut.|اعزفه أربع مرات. بعد كل نغمة يهبط الإصبع ويستريح. لا تسحب الوتر إلى الأعلى.
S Now let each note last two beats, then stop it by touching the string with your left hand.|Laisse durer chaque note deux temps, puis arrête-la en touchant la corde de la main gauche.|دع كل نغمة تدوم ضربتين ثم أوقفها بلمس الوتر بيدك اليسرى.
S Move to string 3, the next one. It is the note A. Two times E, two times A.|Passe à la corde 3, juste à côté. C'est la note A. Deux fois E, deux fois A.|انتقل إلى الوتر 3 المجاور، وهو نغمة A. مرتان E ومرتان A.
X Pulling hard to be loud. The amplifier makes it loud, the finger makes it beautiful.|Tirer fort pour jouer fort. L'ampli donne le volume, le doigt donne la beauté.|الشد بقوة ليعلو الصوت. المكبر يرفع الصوت، والإصبع يجعله جميلًا.
Q Which string is the thickest?|Quelle corde est la plus grosse ?|أي وتر هو الأغلظ؟
A String 4, the note E|La corde 4, la note E|الوتر 4 وهو نغمة E
A String 1, the note G|La corde 1, la note G|الوتر 1 وهو نغمة G
A String 2, the note D|La corde 2, la note D|الوتر 2 وهو نغمة D
Y The bass has four strings, counted from the thinnest.|La basse a quatre cordes, comptées à partir de la plus fine.|للباص أربعة أوتار تُعد من الأرفع.
M One good low note already makes people move.|Une seule bonne note grave fait déjà bouger les gens.|نغمة عميقة واحدة جيدة تجعل الناس يتحركون.
H Play with your thumb for the first day.|Joue avec le pouce le premier jour.|اعزف بإبهامك في اليوم الأول.
R My thumb rests and stays calm|Mon pouce se pose et reste calme|إبهامي مستقر وهادئ
R I can stop a note when I want|Je peux arrêter une note quand je veux|أستطيع إيقاف النغمة متى أردت
# b-one|b-four|5|60
W 4:0*1 4:0*1 3:0*1 3:0*1 ; 2:0*1 2:0*1 2:0*2 ; 1:0*1 1:0*1 1:0*2 ; 4:0*1 3:0*1 2:0*1 1:0*1 / 1:0*1 2:0*1 3:0*1 4:0*1
P Four strings, up and down|Quatre cordes, aller et retour|أربعة أوتار صعودًا ونزولًا
T The four strings|Les quatre cordes|الأوتار الأربعة
G Know the names of all your strings.|Connaître le nom de toutes tes cordes.|اعرف أسماء كل أوتارك.
S You know two strings: E and A. Say each name aloud as you play it.|Tu connais deux cordes : E et A. Dis chaque nom à voix haute en jouant.|أنت تعرف وترين: E وA. قل كل اسم بصوت عالٍ وأنت تعزفه.
S The next string is D. It is a little thinner and a little higher.|La corde suivante est D. Elle est un peu plus fine et un peu plus aiguë.|الوتر التالي هو D. إنه أرفع قليلًا وأعلى قليلًا.
S The last one is G, the thinnest. Now you know all four.|La dernière est G, la plus fine. Tu les connais toutes les quatre.|والأخير هو G، وهو الأرفع. الآن تعرف الأربعة.
S Walk over them: E, A, D, G, and back again. Move your thumb down with your hand so the thick strings stay quiet.|Traverse-les : E, A, D, G, et retour. Descends le pouce avec la main pour que les grosses cordes se taisent.|امشِ عليها: E ثم A ثم D ثم G ثم ارجع. حرّك إبهامك مع يدك إلى الأسفل لتبقى الأوتار الغليظة صامتة.
X Letting old notes ring under new ones. The thumb can rest on the strings you do not play.|Laisser sonner les anciennes notes sous les nouvelles. Le pouce peut se poser sur les cordes inutilisées.|ترك النغمات القديمة ترن تحت الجديدة. يمكن للإبهام أن يستريح على الأوتار التي لا تعزفها.
Q What is the order from thick to thin?|Quel est l'ordre, de la plus grosse à la plus fine ?|ما الترتيب من الغليظ إلى الرفيع؟
A E A D G|E A D G|E A D G
A G D A E|G D A E|G D A E
A A B C D|A B C D|A B C D
Y Each string is five half steps higher than the one before.|Chaque corde est cinq demi-tons plus haut que la précédente.|كل وتر أعلى من الذي قبله بخمسة أنصاف أبعاد.
M These four notes are the landmarks for everything you will play.|Ces quatre notes sont les repères de tout ce que tu joueras.|هذه النغمات الأربع علامات طريقك في كل ما ستعزفه.
H Learn two strings today and two tomorrow.|Apprends deux cordes aujourd'hui et deux demain.|تعلم وترين اليوم ووترين غدًا.
R I can name each string without looking|Je nomme chaque corde sans regarder|أسمي كل وتر من دون أن أنظر
R Only one string sounds at a time|Une seule corde sonne à la fois|يرن وتر واحد فقط في كل مرة
# b-four|b-count|6|66
W 4:0*1 4:0*1 4:0*1 4:0*1 / 3:0*1 3:0*1 3:0*1 3:0*1 ; 4:0*2 3:0*2 / 4:0*2 3:0*2 ; 4:0*1 r*1 4:0*1 r*1 ; 4:0*1 4:0*1 3:0*2 / 2:0*1 2:0*1 3:0*2
P Short, short, long|Court, court, long|قصير، قصير، طويل
T Count and play|Compter et jouer|عُدّ واعزف
G Be the clock of the band.|Être l'horloge du groupe.|كن ساعة الفرقة.
S Say one, two, three, four and play on every number. This is a bar. After four, begin again at one.|Dis un, deux, trois, quatre et joue sur chaque chiffre. C'est une mesure. Après quatre, on recommence à un.|قل واحد، اثنان، ثلاثة، أربعة واعزف مع كل رقم. هذه مازورة. بعد أربعة ابدأ من واحد.
S Long notes: play on one and three. Count all four numbers, but play only two.|Notes longues : joue sur un et trois. Compte les quatre chiffres, mais n'en joue que deux.|نغمات طويلة: اعزف على واحد وثلاثة. عُدّ الأرقام الأربعة لكن اعزف اثنين فقط.
S Now silence. Play on one, stop the string on two. Play on three, stop on four.|Maintenant le silence. Joue sur un, arrête la corde sur deux. Joue sur trois, arrête sur quatre.|الآن الصمت. اعزف على واحد وأوقف الوتر على اثنين. اعزف على ثلاثة وأوقفه على أربعة.
S Mix them: short, short, long. Tap your foot and keep it as steady as a slow walk.|Mélange : court, court, long. Tape du pied, aussi régulier qu'une marche lente.|امزجها: قصير، قصير، طويل. انقر بقدمك بثبات كأنك تمشي ببطء.
X Rushing after a silence. Say the number in the gap.|Se précipiter après un silence. Dis le chiffre dans le vide.|الاستعجال بعد الصمت. قل الرقم في الفراغ.
Q What does the bass player do in a silence?|Que fait le bassiste pendant un silence ?|ماذا يفعل عازف الباص أثناء الصمت؟
A Keeps counting|Il continue à compter|يستمر في العد
A Starts again|Il recommence|يبدأ من جديد
A Plays faster|Il joue plus vite|يعزف أسرع
Y The beat goes on, even when nobody plays.|Le rythme continue même quand personne ne joue.|الإيقاع مستمر حتى حين لا يعزف أحد.
M A band can forgive a wrong note. It cannot forgive a lost beat.|Un groupe pardonne une fausse note, mais pas un temps perdu.|الفرقة تغفر نغمة خاطئة، لكنها لا تغفر إيقاعًا ضائعًا.
H Clap first, then play the same rhythm.|Tape d'abord dans les mains, puis joue le même rythme.|صفّق أولًا ثم اعزف الإيقاع نفسه.
R I count aloud while I play|Je compte à voix haute en jouant|أعد بصوت عالٍ وأنا أعزف
R My notes stop where I want|Mes notes s'arrêtent où je veux|تتوقف نغماتي حيث أريد
# b-pluck|b-press|7|60
W 4:1*1 4:1*1 4:1*2 ; 4:0*1 4:1*1 4:0*1 4:1*1 ; 4:3*1 4:3*1 4:3*2 ; 4:0*1 4:1*1 4:3*2 / 4:3*1 4:1*1 4:0*2
P E, F and G|E, F et G|E وF وG
T Press your first notes|Tes premières notes appuyées|اضغط نغماتك الأولى
G Play E, F and G on the thick string.|Jouer E, F et G sur la grosse corde.|اعزف E وF وG على الوتر الغليظ.
S Put your left index finger on string 4, just behind fret 1. Press and play. This is F.|Pose l'index gauche sur la corde 4, juste derrière la frette 1. Appuie et joue. C'est F.|ضع سبابتك اليسرى على الوتر 4 خلف الفريت 1 مباشرة. اضغط واعزف. هذه F.
S Lift and press: open is E, pressed is F. Your finger stays close to the string.|Lève et appuie : à vide c'est E, appuyé c'est F. Le doigt reste près de la corde.|ارفع واضغط: المفتوح E والمضغوط F. يبقى إصبعك قريبًا من الوتر.
S Now fret 3 with your ring finger, and let the little finger help. This is G.|Maintenant la case 3 avec l'annulaire, aidé par l'auriculaire. C'est G.|الآن الفريت 3 بالبنصر، ودع الخنصر يساعده. هذه G.
S Climb and come down: E, F, G, then G, F, E.|Monte et redescends : E, F, G, puis G, F, E.|اصعد وانزل: E ثم F ثم G، ثم G ثم F ثم E.
X Pressing in the middle of the space. Close to the fret you need half the force.|Appuyer au milieu de la case. Près de la frette, il faut deux fois moins de force.|الضغط في وسط المسافة. قرب الفريت تحتاج إلى نصف القوة.
Q Where do you press?|Où faut-il appuyer ?|أين تضغط؟
A Just behind the fret|Juste derrière la frette|خلف الفريت مباشرة
A On top of the fret|Sur la frette|فوق الفريت
A Far from the fret|Loin de la frette|بعيدًا عن الفريت
Y There the string touches the fret with the least effort.|Là, la corde touche la frette avec le moins d'effort.|هناك يلمس الوتر الفريت بأقل جهد.
M E, F and G are the lowest notes of the band. They belong to you.|E, F et G sont les notes les plus graves du groupe. Elles sont à toi.|E وF وG أعمق نغمات الفرقة، وهي لك.
H The neck is long. Move your hand and do not stretch.|Le manche est long. Déplace la main au lieu de l'étirer.|الرقبة طويلة. حرّك يدك ولا تمدّ أصابعك.
R F and G ring without a buzz|F et G sonnent sans grésiller|ترن F وG من دون أزيز
R My left thumb is behind the neck|Mon pouce gauche est derrière le manche|إبهامي الأيسر خلف الرقبة
# b-press|b-two|7|66
W 3:2*1 3:2*1 3:2*2 ; 3:3*1 3:3*1 3:3*2 ; 3:0*1 3:2*1 3:3*2 ; 4:3*1 4:3*1 3:0*1 3:2*1 / 3:3*1 3:2*1 3:0*1 4:3*1
P From G up to C|De G jusqu'à C|من G صعودًا إلى C
T A, B and C|A, B et C|A وB وC
G Learn three notes on string 3.|Apprendre trois notes sur la corde 3.|تعلّم ثلاث نغمات على الوتر 3.
S String 3 open is A. Put your middle finger on fret 2: this is B.|La corde 3 à vide est A. Pose le majeur case 2 : c'est B.|الوتر 3 المفتوح هو A. ضع الوسطى على الفريت 2: هذه B.
S The ring finger goes next to it, on fret 3. This is C.|L'annulaire se pose à côté, case 3. C'est C.|يقع البنصر بجانبها على الفريت 3. هذه C.
S Three stairs: A, B, C. Say the names.|Trois marches : A, B, C. Dis les noms.|ثلاث درجات: A ثم B ثم C. قل الأسماء.
S Now begin on the thick string: G, G, A, B, then C and back down. You are crossing two strings.|Commence maintenant sur la grosse corde : G, G, A, B, puis C et retour. Tu traverses deux cordes.|ابدأ الآن من الوتر الغليظ: G ثم G ثم A ثم B ثم C ثم انزل. أنت تعبر وترين.
X Looking at both hands. Look at the left one, the right one knows its way.|Regarder les deux mains. Regarde la gauche, la droite connaît le chemin.|النظر إلى اليدين معًا. انظر إلى اليسرى، فاليمنى تعرف طريقها.
Q What is string 3, fret 3?|Quelle note est corde 3, case 3 ?|ما نغمة الوتر 3 عند الفريت 3؟
A C|C|C
A A|A|A
A F|F|F
Y A is open, B is fret 2, and C is one fret higher.|A est à vide, B est case 2 et C une case plus haut.|A مفتوح، وB عند الفريت 2، وC أعلى منها بفريت.
M With seven notes you can already follow many songs.|Avec sept notes, tu peux déjà suivre beaucoup de chansons.|بسبع نغمات يمكنك أن تتابع أغاني كثيرة.
H Play only A and C at first.|Joue d'abord seulement A et C.|اعزف A وC فقط في البداية.
R I can say each name before I play it|Je dis chaque nom avant de le jouer|أقول كل اسم قبل أن أعزفه
R Crossing strings makes no noise|Changer de corde ne fait pas de bruit|الانتقال بين الأوتار بلا ضجيج
# b-frets|b-tune|8|72
W 4:3*1 4:3*1 4:3*1 4:3*1 ; 3:3*1 3:3*1 3:3*1 3:3*1 ; 2:0*1 2:0*1 2:0*1 2:0*1 ; 4:3*1 4:3*1 4:3*1 4:3*1 / 3:3*1 3:3*1 3:3*1 3:3*1 / 2:0*1 2:0*1 2:0*1 2:0*1 / 4:3*2 4:3*2
P Your first bass line|Ta première ligne de basse|أول خط باص لك
T Your first bass line|Ta première ligne de basse|أول خط باص لك
G Play four bars that could be a real song.|Jouer quatre mesures qui pourraient être une vraie chanson.|اعزف أربع مازورات تصلح أغنية حقيقية.
S The song lives on G. Play G four times, evenly, like a heartbeat.|La chanson habite sur G. Joue G quatre fois, régulièrement, comme un cœur qui bat.|بيت الأغنية هو G. اعزف G أربع مرات بانتظام كنبض القلب.
S It goes out to C. The same finger, one string over.|Elle sort vers C. Le même doigt, une corde plus loin.|ثم تخرج إلى C. الإصبع نفسه على الوتر المجاور.
S Then to D, an open string. Your left hand has a moment to rest.|Puis vers D, une corde à vide. La main gauche a un moment de repos.|ثم إلى D وهو وتر مفتوح. ليدك اليسرى لحظة راحة.
S And home to G. Play all four bars and do not stop between them.|Et retour à la maison, sur G. Joue les quatre mesures sans t'arrêter entre elles.|ثم العودة إلى البيت G. اعزف المازورات الأربع من دون توقف بينها.
X Thinking about the note you are playing. Think about the next one.|Penser à la note que tu joues. Pense à la suivante.|التفكير في النغمة التي تعزفها. فكّر في التالية.
Q Which note is home here?|Quelle note est la maison ici ?|أي نغمة هي البيت هنا؟
A G|G|G
A C|C|C
A D|D|D
Y The song begins and ends on G.|La chanson commence et finit sur G.|تبدأ الأغنية وتنتهي على G.
M This is the real job of a bass player: a few notes, in the right place.|Voilà le vrai métier du bassiste : peu de notes, au bon endroit.|هذه مهمة عازف الباص الحقيقية: نغمات قليلة في مكانها الصحيح.
H Play one long note in each bar first.|Joue d'abord une seule longue note par mesure.|اعزف أولًا نغمة طويلة واحدة في كل مازورة.
R I play four bars without stopping|Je joue quatre mesures sans m'arrêter|أعزف أربع مازورات من دون توقف
R All my notes are equally loud|Toutes mes notes ont la même force|كل نغماتي بالقوة نفسها
`);

add('piano', `
# p-keys|p-mc|5|60
W C4*4 ; C4*1 C4*1 C4*2 ; C5*4 ; C4*2 C5*2 / C4*2 C5*2
P C and its high sister|C et sa grande sœur|C وأختها العالية
T Find your home, C|Trouve ta maison, C|اعثر على بيتك C
G Find the note C anywhere on the piano.|Trouver la note C partout sur le piano.|اعثر على نغمة C في أي مكان على البيانو.
S Look for a group of two black keys near the middle. The white key just to their left is C. Press it with your right thumb.|Cherche un groupe de deux touches noires vers le milieu. La touche blanche juste à gauche est C. Appuie avec le pouce droit.|ابحث عن مجموعة من مفتاحين أسودين قرب الوسط. المفتاح الأبيض على يسارهما مباشرة هو C. اضغطه بإبهامك الأيمن.
S Play it three times. The arm is heavy, the finger is soft, and the wrist is loose.|Joue-la trois fois. Le bras est lourd, le doigt doux et le poignet souple.|اعزفها ثلاث مرات. الذراع ثقيلة والإصبع ناعم والمعصم مرتخٍ.
S Go right to the next two black keys. There is another C. It sounds the same, only higher.|Va à droite jusqu'aux deux touches noires suivantes. Voilà un autre C. Il sonne pareil, mais plus aigu.|اذهب يمينًا إلى المفتاحين الأسودين التاليين. هناك C أخرى. صوتها هو نفسه لكنه أعلى.
S Jump between the two: low C, high C. Look at the place first, then move.|Saute de l'un à l'autre : C grave, C aigu. Regarde d'abord l'endroit, puis bouge.|اقفز بينهما: C منخفضة ثم C عالية. انظر إلى المكان أولًا ثم تحرك.
X Looking for the letter. Look for the two black keys instead.|Chercher la lettre. Cherche plutôt les deux touches noires.|البحث عن الحرف. ابحث عن المفتاحين الأسودين بدلًا منه.
Q Where is C?|Où est C ?|أين تقع C؟
A Just left of two black keys|Juste à gauche de deux touches noires|على يسار مفتاحين أسودين مباشرة
A Just left of three black keys|Juste à gauche de trois touches noires|على يسار ثلاثة مفاتيح سوداء
A Between two black keys|Entre deux touches noires|بين مفتاحين أسودين
Y The groups of two and three black keys repeat along the whole piano.|Les groupes de deux et trois touches noires se répètent sur tout le piano.|تتكرر مجموعات المفتاحين والثلاثة السوداء على طول البيانو.
M When you can find C, you can find every other note.|Quand tu sais trouver C, tu sais trouver toutes les autres notes.|حين تجد C تستطيع أن تجد كل النغمات الأخرى.
H Touch only the groups of two black keys, from left to right, first.|Touche d'abord seulement les groupes de deux touches noires, de gauche à droite.|المس أولًا مجموعات المفتاحين الأسودين فقط من اليسار إلى اليمين.
R I find any C in two seconds|Je trouve n'importe quel C en deux secondes|أجد أي C في ثانيتين
R My shoulders are down|Mes épaules sont basses|كتفاي منخفضتان
# p-mc|p-cde|6|60
W C4*1 D4*1 C4*1 D4*1 ; E4*1 E4*1 E4*2 ; C4*1 D4*1 E4*2 ; E4*1 D4*1 C4*2 ; C4*1 D4*1 E4*1 D4*1 / C4*1 E4*1 C4*2
P Up, down and a jump|Monter, descendre et sauter|صعود ونزول وقفزة
T Three neighbours: C, D, E|Trois voisines : C, D, E|ثلاث جارات: C وD وE
G Play three notes with three fingers.|Jouer trois notes avec trois doigts.|اعزف ثلاث نغمات بثلاث أصابع.
S Thumb on C. The next white key, between the two black ones, is D. It belongs to your index finger.|Le pouce sur C. La touche blanche suivante, entre les deux noires, est D. Elle est pour l'index.|الإبهام على C. المفتاح الأبيض التالي بين الأسودين هو D، وهو للسبابة.
S The next one is E, for your middle finger. On the piano the thumb is 1, the index is 2 and the middle finger is 3.|La suivante est E, pour le majeur. Au piano, le pouce est le 1, l'index le 2 et le majeur le 3.|والتالي هو E للوسطى. في البيانو الإبهام 1 والسبابة 2 والوسطى 3.
S Walk up: C, D, E. Let one key go when the next one goes down.|Monte : C, D, E. Lâche une touche quand la suivante descend.|اصعد: C ثم D ثم E. اترك المفتاح حين ينزل المفتاح التالي.
S And down again: E, D, C.|Et redescends : E, D, C.|ثم انزل: E ثم D ثم C.
S Now a small walk with one jump, from C to E. Your fingers stay over their keys.|Maintenant une petite promenade avec un saut, de C à E. Tes doigts restent au-dessus de leurs touches.|الآن جولة صغيرة فيها قفزة من C إلى E. تبقى أصابعك فوق مفاتيحها.
X Lifting the fingers high. They can stay on the keys, like a cat's paw.|Lever les doigts très haut. Ils peuvent rester sur les touches, comme une patte de chat.|رفع الأصابع عاليًا. يمكنها أن تبقى على المفاتيح مثل كف القطة.
Q Which finger is number 1?|Quel doigt est le numéro 1 ?|أي إصبع هو رقم 1؟
A The thumb|Le pouce|الإبهام
A The index finger|L'index|السبابة
A The little finger|L'auriculaire|الخنصر
Y On the piano the thumb plays too, so the count begins there.|Au piano, le pouce joue aussi, donc on commence par lui.|في البيانو يعزف الإبهام أيضًا، لذلك يبدأ العد منه.
M One finger for one key: this is how the hand learns to see.|Un doigt pour une touche : c'est ainsi que la main apprend à voir.|إصبع لكل مفتاح: هكذا تتعلم اليد أن ترى.
H Say the finger numbers aloud: 1, 2, 3.|Dis les numéros des doigts à voix haute : 1, 2, 3.|قل أرقام الأصابع بصوت عالٍ: 1 ثم 2 ثم 3.
R I play C, D, E without looking|Je joue C, D, E sans regarder|أعزف C ثم D ثم E من دون أن أنظر
R Only one note sounds at a time|Une seule note sonne à la fois|ترن نغمة واحدة فقط في كل مرة
# p-cde|p-count|6|66
W C4*1 C4*1 C4*1 C4*1 / D4*1 D4*1 D4*1 D4*1 ; C4*2 D4*2 / E4*4 ; C4*1 r*1 E4*1 r*1 ; E4*1 D4*1 C4*2 / E4*1 D4*1 C4*2
P Hot Cross Buns|Hot Cross Buns|كعك ساخن
T Count to four|Compte jusqu'à quatre|عدّ إلى أربعة
G Know how long each note lasts.|Savoir combien de temps dure chaque note.|اعرف كم تدوم كل نغمة.
S Say one, two, three, four and press a key on each number. One group of four is called a bar.|Dis un, deux, trois, quatre et appuie sur chaque chiffre. Un groupe de quatre s'appelle une mesure.|قل واحد، اثنان، ثلاثة، أربعة واضغط مفتاحًا مع كل رقم. كل مجموعة من أربعة تسمى مازورة.
S A note can last two beats, or four. Keep the key down while you count.|Une note peut durer deux temps, ou quatre. Garde la touche enfoncée pendant que tu comptes.|يمكن أن تدوم النغمة ضربتين أو أربعًا. أبقِ المفتاح مضغوطًا وأنت تعد.
S For a silence, lift the finger and keep counting.|Pour un silence, lève le doigt et continue à compter.|للصمت ارفع إصبعك واستمر في العد.
S Put it together: short, short, long. This is the beginning of an old street song.|Assemble : court, court, long. C'est le début d'une vieille chanson de rue.|اجمعها: قصير، قصير، طويل. هذه بداية أغنية شعبية قديمة.
X Lifting long notes too early. Say the whole count.|Lâcher les notes longues trop tôt. Dis tout le compte.|رفع الإصبع مبكرًا عن النغمات الطويلة. أكمل العد.
Q How do you play a silence?|Comment joue-t-on un silence ?|كيف تعزف الصمت؟
A Lift the finger and keep counting|Lever le doigt et continuer à compter|ترفع إصبعك وتستمر في العد
A Press harder|Appuyer plus fort|تضغط بقوة أكبر
A Go to the next note early|Passer plus tôt à la note suivante|تنتقل مبكرًا إلى النغمة التالية
Y The beat goes on in your head.|Le rythme continue dans ta tête.|الإيقاع مستمر في رأسك.
M With the count you can learn any tune from the page.|Avec le compte, tu peux apprendre n'importe quel air à partir d'une page.|بالعد يمكنك أن تتعلم أي لحن من الورقة.
H Tap the rhythm on your knee first.|Tape d'abord le rythme sur ton genou.|انقر الإيقاع على ركبتك أولًا.
R I count aloud while I play|Je compte à voix haute en jouant|أعد بصوت عالٍ وأنا أعزف
R My long notes last to the end|Mes notes longues durent jusqu'au bout|نغماتي الطويلة تدوم حتى النهاية
# p-hand|p-mary|8|76
W E4*1 D4*1 C4*1 D4*1 ; E4*1 E4*1 E4*2 ; D4*1 D4*1 D4*2 ; E4*1 G4*1 G4*2 ; E4*1 D4*1 C4*1 D4*1 / E4*1 E4*1 E4*2 / D4*1 D4*1 D4*2 / E4*1 G4*1 G4*2 / E4*1 D4*1 C4*1 D4*1 / E4*1 E4*1 E4*1 E4*1 / D4*1 D4*1 E4*1 D4*1 / C4*4
P Mary Had a Little Lamb|Mary Had a Little Lamb|كان لماري حمل صغير
T Your first song|Ta première chanson|أغنيتك الأولى
G Play a whole song with the right hand.|Jouer une chanson entière avec la main droite.|اعزف أغنية كاملة باليد اليمنى.
S The song begins on E, with your middle finger. Down two steps and back up one: E, D, C, D.|La chanson commence sur E, avec le majeur. Deux pas vers le bas, un vers le haut : E, D, C, D.|تبدأ الأغنية على E بالوسطى. خطوتان إلى الأسفل ثم خطوة إلى الأعلى: E ثم D ثم C ثم D.
S Then E three times. The third one is long.|Puis E trois fois. La troisième est longue.|ثم E ثلاث مرات، والثالثة طويلة.
S The same with D: short, short, long.|La même chose avec D : court, court, long.|والشيء نفسه مع D: قصير، قصير، طويل.
S Now a jump: E, then G with your little finger, two times.|Maintenant un saut : E, puis G avec l'auriculaire, deux fois.|الآن قفزة: E ثم G بالخنصر مرتين.
S You have learnt all the pieces. Here is the whole song. It ends at home, on C.|Tu as appris tous les morceaux. Voici toute la chanson. Elle finit à la maison, sur C.|لقد تعلمت كل الأجزاء. هذه الأغنية كاملة، وتنتهي في البيت على C.
X Rushing the notes that repeat. Give each one its beat.|Presser les notes répétées. Donne à chacune son temps.|الإسراع في النغمات المتكررة. أعطِ كل نغمة ضربتها.
Q Which finger plays G?|Quel doigt joue G ?|أي إصبع يعزف G؟
A The little finger, 5|L'auriculaire, 5|الخنصر، رقم 5
A The thumb, 1|Le pouce, 1|الإبهام، رقم 1
A The middle finger, 3|Le majeur, 3|الوسطى، رقم 3
Y Five fingers lie over C, D, E, F and G.|Cinq doigts reposent sur C, D, E, F et G.|خمس أصابع فوق C وD وE وF وG.
M A song you can finish gives you the wish to play the next one.|Une chanson terminée donne envie de jouer la suivante.|الأغنية التي تكملها تمنحك الرغبة في عزف التالية.
H Learn two bars a day.|Apprends deux mesures par jour.|تعلم مازورتين في اليوم.
R I play the song to the end|Je joue la chanson jusqu'au bout|أعزف الأغنية حتى النهاية
R My hand stays in one place|Ma main reste à sa place|تبقى يدي في مكانها
# p-ode|p-lh|6|60
W &C3*4 ; &C3*1 D3*1 C3*1 D3*1 ; &C3*1 D3*1 E3*2 ; &C3*2 G3*2 ; &C3*1 D3*1 E3*1 F3*1 / G3*2 C3*2
P Five notes, left hand|Cinq notes, main gauche|خمس نغمات باليد اليسرى
T Meet your left hand|Ta main gauche|تعرّف إلى يدك اليسرى
G Wake up the left hand with five notes.|Réveiller la main gauche avec cinq notes.|أيقظ يدك اليسرى بخمس نغمات.
S Find the C to the left of the middle. Play it with the little finger of your left hand, softly.|Trouve le C à gauche du milieu. Joue-le doucement avec l'auriculaire de la main gauche.|اعثر على C إلى يسار الوسط. اعزفها برفق بخنصر يدك اليسرى.
S The ring finger takes D. It is the weakest finger, so be patient with it.|L'annulaire prend D. C'est le doigt le plus faible, sois patient avec lui.|البنصر يأخذ D. إنه أضعف الأصابع فاصبر عليه.
S The middle finger takes E. Walk up: C, D, E.|Le majeur prend E. Monte : C, D, E.|والوسطى تأخذ E. اصعد: C ثم D ثم E.
S Now the two ends of the hand: little finger on C, thumb on G. Many songs stand on these two notes.|Maintenant les deux bouts de la main : l'auriculaire sur C, le pouce sur G. Beaucoup de chansons reposent sur ces deux notes.|الآن طرفا اليد: الخنصر على C والإبهام على G. أغانٍ كثيرة تقوم على هاتين النغمتين.
S All five in a row, then home. The left hand uses the same keys, but the fingers come in the opposite order.|Les cinq à la suite, puis retour. La main gauche joue les mêmes touches, mais les doigts sont dans l'ordre inverse.|الخمس على التوالي ثم العودة. اليد اليسرى تعزف المفاتيح نفسها لكن بترتيب معكوس للأصابع.
X Letting the wrist fall under the keys. Keep it level.|Laisser tomber le poignet sous les touches. Garde-le à niveau.|ترك المعصم يهبط تحت المفاتيح. أبقه في مستواها.
Q Which finger of the left hand plays C here?|Quel doigt de la main gauche joue C ici ?|أي إصبع من اليد اليسرى يعزف C هنا؟
A The little finger|L'auriculaire|الخنصر
A The thumb|Le pouce|الإبهام
A The index finger|L'index|السبابة
Y The left hand is a mirror of the right hand.|La main gauche est le miroir de la main droite.|اليد اليسرى مرآة اليمنى.
M The left hand is your bass player. It carries the song.|La main gauche est ton bassiste. Elle porte la chanson.|اليد اليسرى هي عازف الباص عندك، وهي تحمل الأغنية.
H Play each new movement with the right hand first, then copy it.|Joue chaque nouveau geste d'abord à droite, puis copie-le.|اعزف كل حركة جديدة باليمنى أولًا ثم قلّدها.
R My left hand plays five even notes|Ma main gauche joue cinq notes égales|تعزف يدي اليسرى خمس نغمات متساوية
R I know which finger is on C and which is on G|Je sais quel doigt est sur C et lequel est sur G|أعرف أي إصبع على C وأيها على G
# p-left|p-turns|8|66
W C4*1 D4*1 E4*2 & r*4 ; r*4 & C3*1 D3*1 E3*2 ; C4*1 D4*1 E4*2 / r*4 & r*4 / C3*1 D3*1 E3*2 ; C4*4 & C3*4 ; C4*1 D4*1 E4*2 / r*4 / E4*1 D4*1 C4*2 / C4*4 & r*4 / C3*1 D3*1 E3*2 / r*4 / C3*4
P Question and answer|Question et réponse|سؤال وجواب
T The hands take turns|Les mains se répondent|اليدان تتناوبان
G Use both hands, one after the other.|Utiliser les deux mains, l'une après l'autre.|استعمل اليدين واحدة بعد الأخرى.
S The right hand asks a question: C, D, E.|La main droite pose une question : C, D, E.|اليد اليمنى تسأل: C ثم D ثم E.
S The left hand answers with the same notes, lower down.|La main gauche répond avec les mêmes notes, plus bas.|اليد اليسرى تجيب بالنغمات نفسها في موضع أخفض.
S Now without a gap: right, then left. The second hand is ready before the first has finished.|Maintenant sans pause : droite, puis gauche. La deuxième main est prête avant que la première ait fini.|الآن من دون فراغ: اليمنى ثم اليسرى. اليد الثانية جاهزة قبل أن تنتهي الأولى.
S For the first time, both together: C and C, thumb and little finger. Press them at the same moment.|Pour la première fois, les deux ensemble : C et C, pouce et auriculaire. Appuie au même moment.|لأول مرة معًا: C وC بالإبهام والخنصر. اضغطهما في اللحظة نفسها.
S Here is a small talk between your hands. It ends together.|Voici une petite conversation entre tes mains. Elle finit ensemble.|هذه محادثة صغيرة بين يديك، تنتهي معًا.
X Stopping before the left hand comes in. Prepare it early.|S'arrêter avant l'entrée de la main gauche. Prépare-la tôt.|التوقف قبل دخول اليد اليسرى. جهّزها مبكرًا.
Q When do you prepare the second hand?|Quand prépares-tu la deuxième main ?|متى تجهز اليد الثانية؟
A While the first one is still playing|Pendant que la première joue encore|والأولى ما زالت تعزف
A After a long pause|Après une longue pause|بعد وقفة طويلة
A When the song is over|Quand la chanson est finie|حين تنتهي الأغنية
Y Then there is no hole in the music.|Ainsi il n'y a pas de trou dans la musique.|عندها لا يكون في الموسيقى فراغ.
M Taking turns is the easy door to playing with both hands together.|Se répondre est la porte facile vers le jeu à deux mains.|التناوب هو الباب السهل إلى العزف باليدين معًا.
H Say aloud: right, left, right, both.|Dis à voix haute : droite, gauche, droite, ensemble.|قل بصوت عالٍ: يمنى، يسرى، يمنى، معًا.
R There is no gap between my hands|Il n'y a pas de trou entre mes mains|لا فراغ بين يديّ
R The last note sounds with both hands at once|La dernière note sonne avec les deux mains à la fois|ترن النغمة الأخيرة باليدين معًا
`);

add('oud', `
# o-hold|o-one|5|60
W 3:0*4 ; 3:0*1 3:0*1 3:0*1 3:0*1 ; 3:0*2 3:0*2 ; 3:0*1 3:0*1 2:0*1 2:0*1 / 3:0*2 2:0*2
P D and G|D et G|D وG
T One pair, one sound|Une paire, un son|زوج واحد وصوت واحد
G Make one pair of strings sing.|Faire chanter une paire de cordes.|اجعل زوجًا واحدًا من الأوتار يغني.
S Hold the risha loosely. Let your hand fall through the third pair from the thin side. This is D. Listen until it ends.|Tiens la risha sans serrer. Laisse tomber la main à travers la troisième paire en partant des fines. C'est D. Écoute jusqu'au bout.|أمسك الريشة بلا شد. دع يدك تهبط عبر الزوج الثالث من جهة الرفيع. هذه D. استمع حتى تنتهي.
S Four times, always down. The hand falls by its own weight.|Quatre fois, toujours vers le bas. La main tombe par son propre poids.|أربع مرات ودائمًا إلى الأسفل. تهبط اليد بوزنها.
S Slower: two long notes. Both strings of the pair must sound together, like one.|Plus lentement : deux notes longues. Les deux cordes de la paire doivent sonner comme une seule.|أبطأ: نغمتان طويلتان. يجب أن يرن وترا الزوج معًا كوتر واحد.
S The next pair, one step thinner, is G. Two times D, two times G.|La paire suivante, un peu plus fine, est G. Deux fois D, deux fois G.|الزوج التالي الأرفع هو G. مرتان D ومرتان G.
X Squeezing the risha. A tight hand makes a hard sound.|Serrer la risha. Une main crispée donne un son dur.|الضغط على الريشة. اليد المشدودة تعطي صوتًا قاسيًا.
Q How many strings do you touch for one note?|Combien de cordes touches-tu pour une note ?|كم وترًا تلمس للنغمة الواحدة؟
A Two, played as one|Deux, jouées comme une seule|اثنان كأنهما وتر واحد
A One only|Une seule|واحد فقط
A Four|Quatre|أربعة
Y The strings of the oud live in pairs.|Les cordes de l'oud vivent par paires.|أوتار العود تعيش أزواجًا.
M In one warm note you can already hear the whole oud.|Dans une seule note chaude, on entend déjà tout l'oud.|في نغمة دافئة واحدة تسمع العود كله.
H Play with your thumb first, then take the risha.|Joue d'abord avec le pouce, puis prends la risha.|اعزف بإبهامك أولًا ثم خذ الريشة.
R Both strings of the pair sound|Les deux cordes de la paire sonnent|يرن وترا الزوج معًا
R My wrist is soft|Mon poignet est souple|معصمي لين
# o-tune|o-four|6|60
W 4:0*1 4:0*1 4:0*2 ; 3:0*1 3:0*1 2:0*2 ; 1:0*1 1:0*1 1:0*2 ; 4:0*1 3:0*1 2:0*1 1:0*1 / 1:0*1 2:0*1 3:0*1 4:0*1
P Four pairs, up and down|Quatre paires, aller et retour|أربعة أزواج صعودًا ونزولًا
T The four pairs you use most|Les quatre paires les plus utilisées|الأزواج الأربعة الأكثر استعمالًا
G Find A, D, G and C without looking.|Trouver A, D, G et C sans regarder.|اعثر على A وD وG وC من دون أن تنظر.
S The fourth pair from the thin side is A. It is deep and calm.|La quatrième paire en partant des fines est A. Elle est grave et calme.|الزوج الرابع من جهة الرفيع هو A. صوته عميق وهادئ.
S You know the next two: D and G. Say the names as you play.|Tu connais les deux suivantes : D et G. Dis les noms en jouant.|تعرف الزوجين التاليين: D وG. قل الاسمين وأنت تعزف.
S The thinnest pair is C, high and bright.|La paire la plus fine est C, aiguë et brillante.|أرفع زوج هو C، عالٍ ومشرق.
S Walk over all four and back: A, D, G, C. The hand moves as one piece, not only the fingers.|Traverse les quatre et reviens : A, D, G, C. Toute la main se déplace, pas seulement les doigts.|امشِ على الأربعة وارجع: A ثم D ثم G ثم C. تتحرك اليد كلها لا الأصابع وحدها.
X Looking at the strings all the time. Close your eyes and feel the distance.|Regarder les cordes tout le temps. Ferme les yeux et sens la distance.|النظر إلى الأوتار طوال الوقت. أغمض عينيك واشعر بالمسافة.
Q Which pair is the thinnest?|Quelle paire est la plus fine ?|أي زوج هو الأرفع؟
A High C|Le C aigu|C العالي
A A|A|A
A D|D|D
Y From A the pairs go D, G, C, each one higher.|Après A viennent D, G, C, chacune plus aiguë.|بعد A يأتي D ثم G ثم C، وكل زوج أعلى من سابقه.
M Open strings are your friends in every maqam.|Les cordes à vide sont tes amies dans chaque maqam.|الأوتار المفتوحة أصدقاؤك في كل مقام.
H Work with D and G only for a day.|Travaille seulement D et G pendant une journée.|تدرّب على D وG فقط ليوم واحد.
R I can name these four pairs|Je nomme ces quatre paires|أسمي هذه الأزواج الأربعة
R I change pairs without a mistake|Je change de paire sans erreur|أنتقل بين الأزواج بلا خطأ
# o-four|o-count|6|66
W 3:0*1 3:0*1 3:0*1 3:0*1 / 2:0*1 2:0*1 2:0*1 2:0*1 ; 3:0*2 2:0*2 ; 3:0*1 r*1 3:0*1 r*1 ; 3:0*1 3:0*1 2:0*2 / 1:0*1 2:0*1 3:0*2
P Short, short, long|Court, court, long|قصير، قصير، طويل
T Count to four|Compte jusqu'à quatre|عدّ إلى أربعة
G Play with a steady pulse.|Jouer avec une pulsation régulière.|اعزف بنبض ثابت.
S Say one, two, three, four and let the risha fall on every number.|Dis un, deux, trois, quatre et laisse tomber la risha sur chaque chiffre.|قل واحد، اثنان، ثلاثة، أربعة ودع الريشة تهبط مع كل رقم.
S A long note lasts two beats. Play on one and three, and count them all.|Une note longue dure deux temps. Joue sur un et trois, et compte-les tous.|النغمة الطويلة تدوم ضربتين. اعزف على واحد وثلاثة وعُدّ الجميع.
S Silence: play on one, put your hand on the strings on two.|Silence : joue sur un, pose la main sur les cordes sur deux.|الصمت: اعزف على واحد وضع يدك على الأوتار عند اثنين.
S Now short, short, long. This is already a small melody.|Maintenant court, court, long. C'est déjà une petite mélodie.|الآن قصير، قصير، طويل. هذا لحن صغير بالفعل.
X Playing without counting. Your voice keeps your hand honest.|Jouer sans compter. Ta voix garde ta main dans le rythme.|العزف من دون عد. صوتك يضبط يدك.
Q How long is a long note here?|Combien dure une note longue ici ?|كم تدوم النغمة الطويلة هنا؟
A Two beats|Deux temps|ضربتين
A One beat|Un temps|ضربة واحدة
A Eight beats|Huit temps|ثماني ضربات
Y You play on one and wait through two.|On joue sur un et on attend pendant deux.|تعزف على واحد وتنتظر خلال اثنين.
M Later you will learn rhythms such as maqsum. They all stand on this steady count.|Plus tard tu apprendras des rythmes comme maqsum. Tous reposent sur ce compte régulier.|ستتعلم لاحقًا إيقاعات مثل المقسوم، وكلها تقوم على هذا العد الثابت.
H Clap the count first, then play it.|Tape d'abord le compte, puis joue-le.|صفّق العد أولًا ثم اعزفه.
R I count aloud while I play|Je compte à voix haute en jouant|أعد بصوت عالٍ وأنا أعزف
R My beats are even|Mes temps sont égaux|ضرباتي متساوية
# o-risha|o-e|7|60
W 3:2*1 3:2*1 3:2*2 ; 3:0*1 3:2*1 3:0*1 3:2*1 ; 3:3*1 3:3*1 3:3*2 ; 3:0*1 3:2*1 3:3*2 / 3:3*1 3:2*1 3:0*2
P D, E and F|D, E et F|D وE وF
T The first finger on the neck|Le premier doigt sur le manche|أول إصبع على الرقبة
G Find E and F with your ear.|Trouver E et F à l'oreille.|اعثر على E وF بأذنك.
S Put your index finger on the D pair, at the place shown. Press both strings with the tip. This is E. Hear it, then copy it.|Pose l'index sur la paire de D, à l'endroit indiqué. Appuie sur les deux cordes avec le bout du doigt. C'est E. Écoute, puis imite.|ضع سبابتك على زوج D في الموضع المبيّن. اضغط الوترين بطرف الإصبع. هذه E. استمع ثم قلّد.
S Open, pressed: D, E, D, E. If E is too low, slide a little toward the body. If it is too high, slide back.|À vide, appuyé : D, E, D, E. Si E est trop bas, glisse un peu vers la caisse. Trop haut, recule.|مفتوح ثم مضغوط: D ثم E ثم D ثم E. إن كانت E منخفضة فازحف قليلًا نحو الصندوق، وإن كانت عالية فارجع.
S Now F, with the middle finger. It sits very close to the index finger.|Maintenant F, avec le majeur. Il est tout près de l'index.|الآن F بالوسطى، وهي قريبة جدًا من السبابة.
S Three stairs: D, E, F, and back. Leave the index finger down while the middle finger plays.|Trois marches : D, E, F, et retour. Laisse l'index posé pendant que le majeur joue.|ثلاث درجات: D ثم E ثم F ثم ارجع. اترك السبابة مضغوطة والوسطى تعزف.
X Pressing with a flat finger. Stand on the fingertip.|Appuyer avec le doigt à plat. Tiens-toi sur le bout du doigt.|الضغط بإصبع مسطح. قف على طرف الإصبع.
Q Your E is a little too high. What do you do?|Ton E est un peu trop haut. Que fais-tu ?|نغمة E عندك عالية قليلًا. ماذا تفعل؟
A Slide back toward the head|Je recule vers la tête du manche|أرجع قليلًا نحو رأس العود
A Press harder|J'appuie plus fort|أضغط أقوى
A Slide toward the body|Je glisse vers la caisse|أزحف نحو الصندوق
Y A longer string gives a lower note.|Une corde plus longue donne une note plus basse.|كلما طال الوتر انخفضت النغمة.
M On the oud your ear is the teacher. You are training it now.|À l'oud, ton oreille est le professeur. Tu l'entraînes maintenant.|في العود أذنك هي المعلم، وأنت تدرّبها الآن.
H Sing the note first, then look for it with the finger.|Chante d'abord la note, puis cherche-la avec le doigt.|غنّ النغمة أولًا ثم ابحث عنها بإصبعك.
R I find E at the first try, most of the time|Je trouve E du premier coup, le plus souvent|أجد E من أول مرة في أغلب الأحيان
R I hear when a note is too high or too low|J'entends quand une note est trop haute ou trop basse|أسمع حين تكون النغمة عالية أو منخفضة
# o-first|o-g|7|60
W 2:2*1 2:2*1 2:2*2 ; 2:3*1 2:3*1 2:3*2 ; 2:0*1 2:2*1 2:3*2 ; 3:0*1 3:2*1 3:3*1 2:0*1 / 2:2*1 2:3*1 2:2*2
P From D up to Bb and back|De D jusqu'à Bb et retour|من D صعودًا إلى Bb ثم الرجوع
T The same fingers on G|Les mêmes doigts sur G|الأصابع نفسها على G
G Double your notes without a new finger.|Doubler tes notes sans nouveau doigt.|ضاعف نغماتك من دون إصبع جديد.
S Go to the G pair. The index finger stands at the same place as before. Now it plays A.|Va sur la paire de G. L'index se pose au même endroit que tout à l'heure. Il joue maintenant A.|اذهب إلى زوج G. تقف السبابة في الموضع نفسه، وتعزف الآن A.
S The middle finger close to it plays Bb.|Le majeur, tout près, joue Bb.|والوسطى القريبة منها تعزف Bb.
S Three stairs again: G, A, Bb. It is the same shape that you know from D, E, F.|Encore trois marches : G, A, Bb. C'est la même forme que D, E, F.|ثلاث درجات مرة أخرى: G ثم A ثم Bb. إنه الشكل نفسه الذي تعرفه من D وE وF.
S Join both pairs: D, E, F, G, A, Bb. Six notes, two fingers.|Relie les deux paires : D, E, F, G, A, Bb. Six notes, deux doigts.|اجمع الزوجين: D وE وF وG وA وBb. ست نغمات بإصبعين.
X Moving the whole hand to change pairs. Only the arm turns a little.|Déplacer toute la main pour changer de paire. Seul le bras tourne un peu.|تحريك اليد كلها عند تغيير الزوج. يدور الذراع قليلًا فقط.
Q On the G pair, what does the index finger play?|Sur la paire de G, que joue l'index ?|ماذا تعزف السبابة على زوج G؟
A A|A|A
A E|E|E
A C|C|C
Y The same place, but the open string is higher.|Le même endroit, mais la corde à vide est plus aiguë.|الموضع نفسه لكن الوتر المفتوح أعلى.
M Shapes repeat on the oud. What you learn once, you can use many times.|Les formes se répètent sur l'oud. Ce que tu apprends une fois sert souvent.|تتكرر الأشكال على العود. ما تتعلمه مرة تستعمله مرات.
H Play D, E, F first, then the same movement on G.|Joue d'abord D, E, F, puis le même geste sur G.|اعزف D ثم E ثم F أولًا ثم الحركة نفسها على G.
R My A is clean and in tune|Mon A est net et juste|نغمة A عندي نظيفة ومضبوطة
R I change pairs without stopping|Je change de paire sans m'arrêter|أنتقل بين الزوجين من دون توقف
# o-g|o-song|9|72
W 3:0*1 3:3*1 2:0*2 ; 2:2*1 2:0*1 3:3*2 ; 2:0*1 3:3*1 3:2*2 ; 3:3*1 3:2*1 3:0*2 ; 3:0*1 3:3*1 2:0*2 / 2:2*1 2:0*1 3:3*2 / 2:0*1 3:3*1 3:2*2 / 3:3*1 3:2*1 3:0*2
P A little evening song|Petite chanson du soir|أغنية مسائية صغيرة
T Your first song on the oud|Ta première chanson à l'oud|أغنيتك الأولى على العود
G Play a whole small song in four breaths.|Jouer une petite chanson entière en quatre souffles.|اعزف أغنية صغيرة كاملة في أربعة أنفاس.
S First breath: D, F, G. The last note is long. Breathe out with it.|Premier souffle : D, F, G. La dernière note est longue. Expire avec elle.|النَّفَس الأول: D ثم F ثم G. النغمة الأخيرة طويلة، فازفر معها.
S Second breath: A, G, F. It goes over the hill and comes down.|Deuxième souffle : A, G, F. Il passe la colline et redescend.|النَّفَس الثاني: A ثم G ثم F. يعبر التل ثم ينزل.
S Third breath: G, F, E. It stops on E and sounds like a question.|Troisième souffle : G, F, E. Il s'arrête sur E et sonne comme une question.|النَّفَس الثالث: G ثم F ثم E. يتوقف على E كأنه سؤال.
S Last breath: F, E, D. The answer. You are home.|Dernier souffle : F, E, D. La réponse. Tu es à la maison.|النَّفَس الأخير: F ثم E ثم D. هذا هو الجواب، وقد عدت إلى البيت.
S Now all four breaths, one after the other. Leave a little air between them.|Maintenant les quatre souffles, l'un après l'autre. Laisse un peu d'air entre eux.|الآن الأنفاس الأربعة واحدًا بعد الآخر. اترك بينها قليلًا من الهواء.
X Running through the long notes. They are the voice of the song.|Passer trop vite sur les notes longues. Elles sont la voix de la chanson.|المرور السريع على النغمات الطويلة. إنها صوت الأغنية.
Q Which note is home in this song?|Quelle note est la maison dans cette chanson ?|أي نغمة هي البيت في هذه الأغنية؟
A D|D|D
A E|E|E
A A|A|A
Y It begins and ends on D.|Elle commence et finit sur D.|تبدأ وتنتهي على D.
M You have played your first song. Now the maqamat are waiting for you.|Tu as joué ta première chanson. Maintenant les maqamat t'attendent.|عزفت أغنيتك الأولى. والآن تنتظرك المقامات.
H Learn one breath a day.|Apprends un souffle par jour.|تعلم نَفَسًا واحدًا كل يوم.
R I play the four breaths from memory|Je joue les quatre souffles de mémoire|أعزف الأنفاس الأربعة من الذاكرة
R My long notes sing|Mes notes longues chantent|نغماتي الطويلة تغني
`);

// Five levels in every course. A student sees one level at a time.
for (const [k, ends] of Object.entries({guitar:[2,5,8,10,11], bass:[1,3,4,5,6], piano:[1,3,4,5,6], oud:[1,2,4,5,6], read:[1,3,4,5,6]})) COURSES[k].forEach((u, i) => { u.lv = ends.findIndex(e => i < e); });
}
