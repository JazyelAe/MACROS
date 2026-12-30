// ¿A qué ejercicio de la app se refiere un nombre escrito en una rutina? Español de varios países e inglés. Módulo puro.
// Cada nombre se reduce a sus palabras clave («Bench press con mancuernas» → press, banca, mancuerna) y se compara con las de cada ejercicio.

import { actividadDe } from './cardio.js';

/** Minúsculas, sin acentos ni signos. */
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim().replace(/\bln(?=[a-z])/g, 'in');   // en fotos, «Inclinado» se lee «lnclinado»

// Equipo: se traduce dentro del texto, porque otras frases lo mencionan («cruce de poleas»).
const EQUIPOS = [
  [/\b(maquina|multi ?)? ?(smith|multipower|multipoder|multifuerza)( machine)?\b/, 'smith'],
  [/\b(barra|curl) (ez|z|w|romana)\b|\bez (bar|barra)\b|\bez curl\b/, (m) => (/curl/.test(m) ? 'curl barraz' : 'barraz')],
  [/\b(trap|hex) bar\b|\bbarra (hexagonal|trampa)\b/, 'hexagonal'],
  [/\bt ?bar\b|\b(remo|barra|row) (en |con (barra )?)?t\b/, (m) => (/remo|row/.test(m) ? 'remo barrat' : 'barrat')],
  [/\bbarbells?\b|\bbb\b|\bbarra (olimpica|recta|libre|larga)\b|\bbarras\b/, 'barra'],
  [/\bdumbb?ells?\b|\bdbs?\b|\bmancs?\b|\bmancuernas?\b|\bmanquernas?\b|\bmcn[as]*\b/, 'mancuerna'],
  [/\bkettlebells?\b|\bkb\b|\bpesas? rusas?\b/, 'pesarusa'],
  [/\bcables?\b|\bpoleas?\b|\bcrossover machine\b/, 'polea'],
  [/\bmachines?\b|\bmaquinas?\b|\bmaq\b|\bhammer( strength)?\b(?! curl)|\bconvergentes?\b/, 'maquina'],
  [/\bropes?\b|\bcuerdas?\b|\bsoga\b/, 'cuerda'],
  [/\b(medicine|med|slam) ball\b|\bbalon medicinal\b|\bpelota medicinal\b/, 'balon'],
  [/\b(swiss|stability|exercise) ball\b|\bfitball\b|\bpelota( suiza)?\b/, 'balon'],
  [/\bbands?\b|\bbandas?( elasticas?)?\b|\bligas?\b/, 'banda'],
  [/\bplates?\b|\bdiscos?\b/, 'disco'],
  [/\bbody ?weight\b|\bpeso corporal\b|\bsin peso\b|\bbw\b|\bair squat\b/, (m) => (/squat/.test(m) ? 'sentadilla corporal' : 'corporal')],
  [/\blandmine\b|\bbarra en ancla\b|\bmina\b/, 'landmine']
];
// Movimientos → palabras clave, en orden: lo largo y particular antes que lo general. Cada palabra del nombre se usa una sola vez.
const FRASES = [
  // --- antes que nada, lo que se confundiría con otra cosa
  [/\bencogimientos? abdominal(es)?\b/, 'crunch'],
  [/\bbench dips?\b|\bfondos? (en|entre|de) (el )?(banco|bancos|silla)\b/, 'fondo banco'],
  [/\bbent ?over( barra)? rows?\b/, 'remo barra'],
  [/\baperturas? en banco (con |en )?polea\b/, 'apertura bancopolea polea'],
  [/\b(cruces?|aperturas?|crossover|fly(es)?)( de| en| con)?( poleas?)? bajas?\b|\blow to high (polea )?fl(y|ies|yes)\b/, 'cruce poleabaja polea'],
  [/\b(zancadas?|desplantes?|estocadas?|lunges?) (hacia )?(atras|invers[oa]s?|revers[oa]s?)\b/, 'zancada atras'],
  [/^ chest press(es)? $/, 'press pecho maquina'],
  [/^ press( de)? pecho $/, 'press banca'],
  [/\bsentadillas? copa\b/, 'sentadilla goblet'],
  [/\bflexiones (de|con|en) rodillas\b/, 'flexion rodillas'],
  [/\b(alternat(e|ing) )?(biceps? )?curls?( de)?( biceps)? (altern\w+)( mancuerna)?\b|\balternat(e|ing) (mancuerna )?curls?\b/, 'curl biceps mancuerna'],
  [/\bskull ?crushers?\b|\b(french|lying triceps?) (press|extensions?)\b|\brompe ?craneos?\b|\bpress(es)? franc?es(es)?\b|\bpress frances\b|\bextension(es)?( de)? triceps (acostad[oa]|tumbad[oa])\b/, 'pressfrances'],
  [/\b(triceps? )?(overhead|behind the neck) (polea |triceps? |mancuerna |cuerda )*extensions?\b|\bextension(es)?( de)?( triceps)? (sobre|por encima de|tras|detras de)( la)? (cabeza|nuca)\b|\btras ?nuca triceps\b|\bcopas?( de| para)?( triceps)?\b|\btriceps (sobre (la )?cabeza|tras ?nuca)\b|\bextension tras ?nuca\b/,
    (m) => `extension triceps cabeza${/polea/.test(m) ? ' polea' : ''}${/mancuerna/.test(m) ? ' mancuerna' : ''}`],
  [/\btriceps? (cuerda )?(push|press) ?downs?\b|\b(cuerda )?push ?downs?\b|\bjalon(es)?( de| para) triceps\b|\btriceps? (extensions?|ext)\b|\b(extension(es)?|ext|jalon)( de)?( brazos?)? triceps\b|\btriceps( (en|con))?( la)?( polea( alta)?| cuerda)( con cuerda)?\b/,
    (m) => `extension triceps${/polea|down|jalon/.test(m) ? ' polea' : ''}${/cuerda/.test(m) ? ' cuerda' : ''}`],
  [/\bcurls?( de)?( biceps)?( en)? polea( alta| baja)?\b/, (m) => (/alta/.test(m) ? 'curl biceps poleaalta' : 'curl biceps polea')],
  // --- pierna
  [/\b(bulgarian|split) (split )?squats?\b|\bsplit squats?\b|\b(sentadillas?|desplantes?|zancadas?|estocadas?) bulgaras?\b|\bbulgaras?\b/, 'bulgara'],
  [/\bfront squats?\b|\bsentadillas? (frontal(es)?|delantera|por delante)\b/, 'sentadilla frontal'],
  [/\bhack squats?\b|\b(sentadillas? )?(en )?(maquina )?(hack|jaca)\b/, 'sentadilla hack'],
  [/\bgoblet( squats?)?\b|\bsentadillas? (goblet|copa|caliz)\b/, 'sentadilla goblet'],
  [/\boverhead squats?\b|\bsentadillas? (con barra )?sobre (la )?cabeza\b/, 'sentadilla overhead'],
  [/\bbox squats?\b|\bsentadillas? (al|en|a) (cajon|caja|banco)\b/, 'sentadilla cajon'],
  [/\bbelt squats?\b|\bsentadillas? (con|en) cinturon\b/, 'sentadilla cinturon'],
  [/\bpendulum squats?\b|\bsentadillas? (en )?pendul[oa]\b/, 'sentadilla pendulo'],
  [/\bjump squats?\b|\bsquat jumps?\b|\bsentadillas? (con )?salto\b/, 'sentadilla salto'],
  [/\bpistol( squats?)?\b|\bsentadillas? (a|con) una pierna\b/, 'sentadilla pistol'],
  [/\bwall sits?\b|\bsentadillas? (en|contra)( la)? pared\b|\bisometrica en pared\b/, 'sentadilla pared'],
  [/\bsumo squats?\b|\bsentadillas? sumo\b|\bplie\b/, 'sentadilla sumo'],
  [/\b(back )?squats?\b|\bsentadillas?( libres?| traseras?| profundas?)?\b|\bcuclillas\b/, 'sentadilla'],
  [/\bleg press\b|\bprensas?( de)?( piernas?| inclinada| 45( grados)?| cuadriceps)*\b/, 'prensa'],
  [/\bleg ext(ensions?)?\b|\b(extension(es)?|ext|sillon|silla)( de| en)?( maquina)?( de)? (cuadriceps|piernas?|rodillas?)\b|\bcuadriceps en (maquina|sillon)\b/, 'extension cuadriceps'],
  [/\bnordic (ham(string)? )?curls?\b|\b(curl )?nordicos?\b/, 'nordico'],
  [/\bglute ham raises?\b|\bghr\b|\bghd\b/, 'ghr'],
  [/\b(lying|prone) (leg|ham(string)?) curls?\b|\b(curl|flexion|camilla)( de| en)?( maquina)?( de)? (femoral(es)?|piernas?|isquios?(tibiales)?) (acostad[oa]|tumbad[oa]|boca abajo|prono)\b|\bfemoral(es)? (acostad[oa]|tumbad[oa])\b|\bcamilla( de)? (isquios?(tibiales)?|femoral(es)?)\b/, 'curl femoral acostado'],
  [/\bseated (leg|ham(string)?) curls?\b|\b(curl|flexion)( de)? (femoral(es)?|piernas?|isquios?(tibiales)?) sentad[oa]\b|\bfemoral(es)? sentad[oa]\b/, 'curl femoral sentado'],
  [/\bstanding (leg|ham(string)?) curls?\b|\b(curl|flexion)( de)? (femoral(es)?|piernas?) (de |en )?(pie|parad[oa])\b/, 'curl femoral pie'],
  [/\b(leg|ham(string)?) curls?\b|\b(curl|flexion(es)?)( de)? (femoral(es)?|piernas?|isquios?(tibiales)?|rodillas?)\b|\bfemoral(es)?( en)? maquina\b/, 'curl femoral'],
  [/\b(romanian|stiff leg(ged)?|straight leg(ged)?) dead ?lifts?\b|\brdls?\b|\b(peso muerto )?ruman[oa]s?\b|\bpeso muerto (piernas? (rigidas?|rectas?|semirrigidas?)|rigido)\b/, 'pesomuerto rumano'],
  [/\bsumo dead ?lifts?\b|\bpeso muerto (tipo )?sumo\b/, 'pesomuerto sumo'],
  [/\bdead ?lifts?\b|\bpeso muerto( convencional| tradicional| clasico)?\b|\bpm convencional\b/, 'pesomuerto'],
  [/\bgood ?mornings?\b|\bbuenos dias\b/, 'buenosdias'],
  [/\b(walking |reverse |back(ward)? )?lunges?\b|\b(zancadas?|desplantes?|estocadas?|tijeras?|lunges?)( (caminando|caminadas?|alternadas?|frontales|al frente))?\b/, (m) => (/reverse|back/.test(m) ? 'zancada atras' : 'zancada')],
  [/\bstep ?ups?\b|\bsubidas? (al|a|en) (banco|cajon|step|escalon)\b/, 'subidabanco'],
  [/\bbox jumps?\b|\bsaltos? (al|a|en) (cajon|caja|banco)\b/, 'saltocajon'],
  [/\bsled push\b|\b(empuje de |empujar )?trineo\b/, 'trineo'],
  [/\b(barbell )?hip ?thrusts?\b|\bempujes? (de )?caderas?\b|\belevacion(es)? (de )?(cadera|pelvis)\b/, 'hipthrust'],
  [/\bglute bridges?\b|\bpuentes?( de)?( gluteos?| cadera)?\b/, 'puente'],
  [/\b(glute |cable |donkey )?kick ?backs?( de)? gluteos?\b|\bglute kick ?backs?\b|\bdonkey kicks?\b|\bpatadas?( de| para)? gluteos?\b|\bpatadas? (traseras?|de burro|hacia atras)\b/, 'patadagluteo'],
  [/\bhip abductions?\b|\babduct\w*( de)?( cadera| piernas?)?( maquina)?\b|\babduccion(es)?( de)?( cadera| piernas?)?\b/, 'abduccion'],
  [/\bhip adductions?\b|\badduct\w*( de)?( cadera| piernas?)?\b|\baduct\w*( de)?( cadera| piernas?)?\b|\baduccion(es)?( de)?( cadera| piernas?)?\b/, 'aduccion'],
  [/\bpull throughs?\b|\bjalon entre (las )?piernas\b/, 'pullthrough'],
  [/\breverse hyper(extension)?s?\b|\bhiper ?extension(es)? inversas?\b/, 'hiperinversa'],
  [/\b(back|lower back|lumbar) extensions?\b|\bhiper ?extension(es)?( lumbar(es)?)?\b|\bhyper ?extensions?\b|\bextension(es)?( de)? (lumbar(es)?|espalda( baja)?|tronco)\b|\blumbares\b|\bbanco romano\b/, 'lumbar'],
  [/\bdonkey calf raises?\b|\b(pantorrillas?|gemelos?|talones) (tipo )?burro\b/, 'pantorrilla burro'],
  [/\b((standing|seated) )?calf (raises?|press)\b|\bcalves\b|\b(elevacion(es)?|extension(es)?|subidas?|levantamientos?)( de| en)? (talon(es)?|gemelos?|pantorrillas?|puntillas|puntas)\b|\bpantorrillas?\b|\bgemelos?\b|\bsoleo\b|\bcostureras?\b/,
    (m) => (/seated|soleo|costurera/.test(m) ? 'pantorrilla sentado' : /standing/.test(m) ? 'pantorrilla pie' : 'pantorrilla')],
  // --- hombro
  [/\bface ?pulls?\b|\bjalon(es)? (a |hacia )(la )?cara\b|\btiron a la cara\b/, 'facepull'],
  [/\bupright rows?\b|\bremos? (al|a la|a) (menton|cuello|barbilla)\b|\bremo (vertical|parado) (con|en)\b/, 'remomenton'],
  [/\breverse (pec|peck) (deck|fly)\b|\b(pec|peck) deck (invertid[oa]|invers[oa]|posterior(es)?)\b|\b(aperturas?|vuelos?|contractora|mariposa) (posterior(es)?|invertid[oa]s?|invers[oa]s?|invertidos?)( en)? maquina\b/, 'pajaro maquina'],
  [/\b(bent over |rear )?(rear|reverse) (delts?|deltoids?|laterals?|lat)? ?(fly(es|s)?|flies|raises?)\b|\brear delts?\b|\bpajar[oa]s?\b|\b(vuelos?|aperturas?|elevacion(es)?|laterales)( laterales)? (posterior(es)?|invertid[oa]s?|invers[oa]s?|inclinad[oa]s? hacia adelante|para hombro posterior|de hombro posterior)\b|\b(deltoides?|hombros?) posterior(es)?\b|\bbird posterior\b/, 'pajaro'],
  [/\b(side |cable )?lateral raises?\b|\bside raises?\b|\b(elevacion(es)?|vuelos?|levantamientos?|aperturas?|elev)( de)?( hombros?)? laterales?\b|\bvuelos? laterales?\b|^laterales\b|\b(elevacion(es)?|vuelos?) lateral(es)?\b|\blaterales( de)? hombros?\b/, 'elevacion lateral'],
  [/\bfront raises?\b|\b(elevacion(es)?|vuelos?|levantamientos?|elev)( de)?( hombros?)? (frontal(es)?|al frente)\b|\bfrontales( de)? hombros?\b/, 'elevacion frontal'],
  [/\by raises?\b|\belevacion(es)? en y\b/, 'elevacion ye'],
  [/\bpush ?press\b/, 'pushpress'],
  [/\b(overhead|military|shoulder|strict) press(es)?\b|\bohp\b|\bpress(es)?( de)? (hombros?|militar(es)?|deltoides)\b|\bpress militar\b|\bpress sobre (la )?cabeza\b|\bpress vertical\b/, (m) => (/militar|ohp|overhead|strict/.test(m) ? 'press hombro militar' : 'press hombro')],
  [/\b(external|internal) rotations?\b|\brotacion(es)? (externas?|internas?)( de hombro)?\b/, (m) => (/intern/.test(m) ? 'rotacion interna' : 'rotacion externa')],
  [/\bpike push ?ups?\b|\bflexion(es)? (en )?(pica|pike)\b/, 'flexion pica'],
  [/\bhandstand push ?ups?\b|\bhspu\b|\bflexion(es)? (de |en )?(pino|parado de manos|vertical(es)?)\b/, 'flexion pino'],
  // --- espalda
  [/\bshrugs?\b|\bencogimientos?( de)?( hombros?| trapecios?)?\b/, 'encogimiento'],
  [/\bmuscle ?ups?\b/, 'muscleup'],
  [/\bfront lever\b/, 'frontlever'],
  [/\b(assisted|asistid[oa]s?) (pull|chin) ?ups?\b|\b(dominadas?|pull ups?|chin ups?) (asistidas?|en maquina|con asistencia|con ayuda)\b/, 'dominada asistida'],
  [/\bchin ?ups?\b|\bdominadas? (supinas?|agarre supino)\b/, 'dominada supino'],
  [/\bpull ?ups?\b|\bdominadas?( pronas?| estrictas?| lastradas?| libres)?\b/, 'dominada'],
  [/\b(straight arm|stiff arm) (pull ?downs?|pushdowns?)\b|\bpull ?downs? (con )?brazos? rectos?\b|\bjalon(es)? (con )?brazos? (rectos?|extendidos?)\b|\bpull ?overs?\b/, (m) => (/over/.test(m) ? 'pullover' : 'pullover polea')],
  [/\blat(eral)? pull ?downs?\b|\bpull ?downs?\b|\bjalon(es)?( dorsal(es)?)?( (al|a|de|hacia el) (pecho|frente|dorsal(es)?|torso))?( en polea( alta)?)?\b|\bpolea (al pecho|dorsal|alta (al )?pecho)\b|\btiron al pecho\b/, 'jalon'],
  [/\bchest supported (mancuerna |barrat )?rows?\b|\bseal rows?\b|\bremos?( (con|en))?( maquina)? (pecho apoyado|apoyo( en| de)?( el)? pecho|apoyado( en banco)?|banco inclinado)\b/, 'remo pechoapoyado'],
  [/\b(seated|low) (cable |pulley )?rows?\b|\bcable rows?\b|\bremos? (gironda|bajo|sentad[oa](?! (en |con )?(la )?maquina)( en)?( polea)?( baja)?|en polea baja|polea baja|horizontal( en)?( polea)?)\b|^ polea baja\b/, 'remo sentado polea'],
  [/\binverted rows?\b|\baustralian pull ups?\b|\bremos? (invertid[oa]|australian[oa])\b|\bdominadas? australianas?\b/, 'remo invertido'],
  [/\brenegade rows?\b|\bremos? renegad[oa]\b/, 'remo renegado'],
  [/\bhigh rows?\b|\bremos? alto\b/, 'remoalto'],
  [/\brows?\b|\bremos?\b/, 'remo'],
  // --- pecho
  [/\b(peck?|pec) ?(deck|dec|fly)\b|\bpeck?\b|\bmariposas?\b|\bcontractoras?( de pecho)?\b|\bbutterfly( machine)?\b|\bmachine fly(es)?\b|\bfly(es)? (en )?maquina\b/, 'apertura maquina'],
  [/\bcable (crossovers?|cross|fly(es)?|flies)\b|\bcross ?overs?\b|\bcruces?( de| en| con)?( poleas?| cables?)?\b|\bpoleas? cruzadas?\b|\baperturas?( de pecho)?( en| con) poleas?( altas?| medias?)?\b/, 'cruce polea'],
  [/\b(chest |db )?(fly(es|s)?|flies)\b|\baperturas?( de)?( pecho)?\b|\bcristos?\b|\baberturas?\b/, 'apertura'],
  [/\bfloor press\b|\bpress(es)? (en|desde) (el )?(piso|suelo)\b/, 'press piso'],
  [/\bsvend press\b|\bpress svend\b/, 'press svend disco'],
  [/\b(close|narrow) ?grip bench( press)?\b|\bpress(es)?( de)?( banca| pecho)?( (con|en))?( agarre)? (cerrado|estrecho)\b/, 'press cerrado triceps'],
  [/\bincline (bench )?press(es)?\b|\bincline bench\b|\b(press(es)?|banca)( de)?( banca| pecho)?( superior)? inclinad[oa]s?\b|\bpress(es)?( de)? pecho superior\b/, 'press inclinado'],
  [/\bdecline (bench )?press(es)?\b|\bdecline bench\b|\b(press(es)?|banca)( de)?( banca| pecho)? declinad[oa]s?\b/, 'press declinado'],
  [/\b(flat )?bench( press(es)?)?\b|\bchest press(es)?\b|\bpress(es)?( de)?( pecho| banca| banco| plano)+( plan[oa]| horizontal)?\b|\bbanca( plana)?\b|\bpress plan[oa]\b/, (m) => (/chest|pecho/.test(m) && !/banca|bench|plan/.test(m) ? 'press pecho' : 'press banca')],
  [/\bknee push ?ups?\b|\b(flexion(es)?|lagartijas?) (de |con |en )?rodillas\b/, 'flexion rodillas'],
  [/\b(diamond|close grip) push ?ups?\b|\b(flexion(es)?|lagartijas?|push ups?) (cerrad[oa]s?|diamante)\b/, 'flexion cerrada'],
  [/\bdecline push ?ups?\b|\b(flexion(es)?|lagartijas?|push ups?) (declinadas?|(con )?(los )?pies elevados)\b/, 'flexion declinada'],
  [/\bincline push ?ups?\b|\b(flexion(es)?|lagartijas?|push ups?) (inclinadas?|(con )?(las )?manos elevadas)\b/, 'flexion inclinada'],
  [/\bpush ?ups?\b|\blagartijas?\b|\bflexion(es)?( de)?( brazos?| pecho| codos?)?\b|\bplanchas? de pecho\b/, 'flexion'],
  [/\b(assisted|asistid[oa]s?) dips?\b|\b(fondos?|dips?) (asistid[oa]s?|con asistencia)\b/, 'fondo asistido'],
  [/\bdips?\b|\bfondos?( (en|entre|de))?( paralelas?| triceps| pecho)?\b|\bparalelas\b/, 'fondo'],
  // --- brazo
  [/\bjm press\b|\bpress jm\b/, 'pressjm'],
  [/\btate press\b|\bpress tate\b/, 'presstate'],
  [/\btriceps? kick ?backs?\b|\bkick ?backs?\b|\bpatadas?( de| para)? (triceps|mula)\b|\bpatadas? triceps\b/, 'patadatriceps'],
  [/\b(cross ?body|cruzad[oa]) hammer curls?\b|\b(curl )?martillos? cruzad[oa]s?\b/, 'curl martillo cruzado'],
  [/\bhammer curls?\b|\b(curls?( de)?( biceps)?( tipo| en| agarre)? )?martillos?\b/, 'curl martillo'],
  [/\bpreacher curls?\b|\bscott curls?\b|\b(curls?( de)?( biceps)?( (en|con))?( banco| barra)? )?(predicador|scott)\b|\bbanco scott\b/, 'curl predicador'],
  [/\bconcentration curls?\b|\b(curls?( de)?( biceps)? )?concentrad[oa]s?\b/, 'curl concentrado'],
  [/\bspider curls?\b|\bcurl( tipo| en)? (arana|spider)\b/, 'curl arana'],
  [/\bdrag curls?\b|\bcurl( de)? arrastre\b/, 'curl arrastre'],
  [/\bzottman( curls?)?\b|\bcurl zottman\b/, 'curl zottman'],
  [/\bincline (dumbbell |mancuerna )?(biceps? )?curls?\b|\bcurls?( de)?( biceps)? inclinad[oa]\b|\bcurls?( de)?( biceps)?( (con|en))?( mancuerna)?( en)? banco inclinado\b/, 'curl inclinado'],
  [/\breverse (barbell |barra )?curls?\b|\bcurls?( de)?( biceps)? (invers[oa]|invertid[oa]|pron[oa]|agarre prono)\b/, 'curl inverso'],
  [/\bwrist curls?\b|\bcurls?( de)? (munecas?|antebrazos?)\b|\bflexion(es)?( de)? munecas?\b|\bantebrazos?\b/, 'curl muneca'],
  [/\bwrist rollers?\b|\brodillo( de)? munecas?\b/, 'rodillomuneca'],
  [/\bfarmer'?s? (walks?|carry|carries)\b|\b(caminata|paseo|marcha)( del?)? granjero\b|\bfarmers?( s)?( walks?| carry| carries)?\b/, 'granjero'],
  [/\b(dead|bar) hangs?\b|\b(colgarse|colgado|suspension)( de| en)?( la)? barra\b/, 'colgarse'],
  [/\bbiceps? curls?\b|\bcurls?( de)?( biceps?)?\b|\bbiceps\b/, 'curl biceps'],
  // --- abdomen
  [/\bside planks?\b|\bplanchas? laterale?s?\b/, 'plancha lateral'],
  [/\breverse planks?\b|\bplanchas? inversas?\b/, 'plancha inversa'],
  [/\bplanks?\b|\bplanchas?( abdominal(es)?| frontal(es)?| isometricas?)?\b/, 'plancha'],
  [/\brussian twists?\b|\bgiros? rusos?\b|\btwists? rusos?\b/, 'girorruso'],
  [/\b(ab|abdominal) (wheel|roller)( roll ?outs?)?\b|\broll ?outs?\b|\brueda abdominal\b|\brodillo abdominal\b|\bab wheel\b/, 'ruedaabdominal'],
  [/\bpallof( press)?\b|\bpress pallof\b/, 'pallof'],
  [/\b(wood ?chop(per)?s?|lenador(es)?)\b/, 'lenador'],
  [/\bside bends?\b|\binclinacion(es)? laterale?s?\b/, 'inclinacionlateral'],
  [/\bmountain climbers?\b|\bescaladores?\b|\balpinistas?\b/, 'escalador'],
  [/\bdead ?bugs?\b|\bbicho muerto\b/, 'bichomuerto'],
  [/\bbird dogs?\b|\bperro (y )?pajaro\b/, 'birddog'],
  [/\bhollow( (body|hold|rock)s?)*\b|\bhueco\b/, 'hollow'],
  [/\b(heel|toe) (touch|touches|taps)\b|\btoques?( de| a)? (talon(es)?|puntas)\b/, 'toquetalones'],
  [/\bdragon flags?\b|\bbandera( del)? dragon\b/, 'banderadragon'],
  [/\bl ?sits?\b/, 'lsit'],
  [/\btoes? to bar\b|\bpies a la barra\b/, 'piesbarra'],
  [/\b(v ?ups?|v sits?)\b|\babdominal(es)? en v\b/, 'abdominalv'],
  [/\bsit ?ups?\b|\babdominal(es)? complet[oa]s?\b/, 'abdominalcompleto'],
  [/\b(hanging )?knee raises?\b|\belevacion(es)?( de)? rodillas?\b|\brodillas al pecho\b/, 'rodillas'],
  [/\bcaptain'?s? chair\b|\b(en )?(torre|silla romana|paralelas de abdomen)\b/, 'torre'],
  [/\bhanging leg raises?\b|\belevacion(es)?( de)? piernas? (colgad[oa]|en barra|suspendid[oa]|en suspension)\b/, 'elevacion piernas colgado'],
  [/\b(lying )?leg raises?\b|\b(elevacion(es)?|levantamientos?)( de)? piernas?\b/, 'elevacion piernas'],
  [/\bbicycle( crunch(es)?)?\b|\b(crunch|abdominal(es)?) (en |de )?bicicleta\b/, 'crunch bicicleta'],
  [/\breverse crunch(es)?\b|\b(crunch(es)?|abdominal(es)?) invers[oa]s?\b/, 'crunch inverso'],
  [/\b(oblique|cross(body)?) crunch(es)?\b|\b(crunch(es)?|abdominal(es)?) (cruzad[oa]s?|oblicuos?)\b|\boblicuos\b/, 'crunch cruzado'],
  [/\bcrunch(es)?\b|\bencogimientos? abdominal(es)?\b|\babdominal(es)?\b|\babs\b|\babdomen\b/, 'crunch'],
  [/\b(torso|trunk) (rotation|twist)s?\b|\brotacion(es)?( de)? (torso|tronco)\b/, 'rotacion torso'],
  [/\bsuperman\b/, 'superman'],
  // --- cuerpo completo
  [/\b(power |hang )?cleans? (and|&) (jerk|press)\b|\bcargadas? y (press|envion)\b/, 'cargadapress'],
  [/\b(power |hang )?cleans?\b|\bcargadas?\b/, 'cargada'],
  [/\b(power |hang )?snatch(es)?\b|\barranques?\b/, 'arranque'],
  [/\bthrusters?\b/, 'thruster'],
  [/\b(pesarusa )?swings?( con)?( pesarusa)?\b|\bbalanceos?( con)?( pesarusa)?\b/, 'swing'],
  [/\bturkish get ?ups?\b|\blevantamiento turco\b/, 'turco'],
  [/\bburpees?\b/, 'burpee'],
  [/\b(ball )?slams?\b|\bazotes?( de)?( balon)?\b/, 'azote balon'],
  // --- posición y agarre
  [/\bincline[d]?\b|\binclinad[oa]s?\b/, 'inclinado'], [/\bdecline[d]?\b|\bdeclinad[oa]s?\b/, 'declinado'],
  [/\bseated\b|\bsentad[oa]s?\b/, 'sentado'], [/\bstanding\b|\bde pie\b|\bparad[oa]s?\b/, 'pie'], [/\blying\b|\bprone\b|\bacostad[oa]s?\b|\btumbad[oa]s?\b|\bboca (abajo|arriba)\b/, 'acostado'],
  [/\b(single|one)( |-)?(arm|hand)(ed)?\b|\b(a|con) (una|1) mano\b|\b(a )?un brazo\b/, 'unamano'], [/\b(single|one)( |-)?leg(ged)?\b|\b(a|con) una pierna\b|\bunilateral(es)?\b/, 'unapierna'],
  [/\bclose grip\b|\bnarrow\b|\b(agarre )?(cerrado|estrecho)\b/, 'cerrado'], [/\bwide( grip)?\b|\b(agarre )?(abierto|ancho|amplio)\b/, 'abierto'],
  [/\bneutral( grip)?\b|\b(agarre )?neutro\b|\b(agarre |barra )?(en )?v\b|\btriangulo\b|\bmaneral v\b/, 'neutro'], [/\b(underhand|supinated|reverse grip|palms? up)\b|\b(agarre )?(supino|supinad[oa]|invertido|inverso)\b/, 'supino'],
  [/\b(overhand|pronated)\b|\b(agarre )?(prono|pronad[oa])\b/, ' '], [/\bpredicador\b/, 'predicador'], [/\bcolgad[oa]s?\b|\bhanging\b/, 'colgado'], [/\blaterales\b/, 'elevacion lateral']
];
// Palabras que no distinguen un ejercicio de otro
const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'con', 'a', 'al', 'y', 'o', 'para', 'por', 'un', 'una', 'tu', 'su', 'the', 'with', 'on', 'and', 'or', 'of', 'to', 'in', 'at', 'cada', 'lado', 'lados', 'mano', 'brazo', 'brazos',
  'alta', 'alto', 'altas', 'media', 'agarre', 'grip', 'tipo', 'ejercicio', 'exercise', 'alterno', 'alternado', 'alternados', 'alternadas', 'alternando', 'alternate', 'alternating', 'ambos', 'ambas', 'plano', 'flat', 'libre', 'libres', 'peso', 'weighted', 'lastrado', 'lastrados', 'lastradas', 'lastrada', 'grados', 'normal', 'clasico', 'plana', 'planas', 'planos', 'convencional', 'conventional', 'tradicional', 'baja', 'bajo', 'banco', 'bench', 'recta', 's', 'c',
  'pausa', 'pausas', 'pausado', 'pausada', 'paused', 'lento', 'lenta', 'explosivo', 'explosiva', 'controlado', 'controlada', 'parciales', 'negativas', 'isometrico', 'tempo', 'seg', 'segundos']);

const EQUIPO = new Set(['barra', 'barraz', 'mancuerna', 'maquina', 'polea', 'smith', 'corporal', 'pesarusa', 'banda', 'disco', 'landmine']);
const DETALLE = new Set(['pie', 'sentado', 'acostado', 'unamano', 'unapierna', 'cerrado', 'abierto', 'neutro', 'supino', 'cuerda', 'militar', 'biceps', 'pecho', 'colgado', 'dos']);
const peso = (p) => (EQUIPO.has(p) ? 0.7 : DETALLE.has(p) ? 0.8 : p === 'inclinado' || p === 'declinado' ? 1.2 : 2);

/** Palabras clave de un nombre. */
export function claves(nombre) {
  let t = ` ${plano(nombre)} `;
  const halladas = [], traducir = (por, m) => (typeof por === 'function' ? por(m) : por);
  for (const [re, por] of EQUIPOS) t = t.replace(new RegExp(re.source, 'g'), (m) => ` ${traducir(por, m)} `).replace(/ +/g, ' ');
  for (const [re, por] of FRASES) t = t.replace(new RegExp(re.source, 'g'), (m) => { halladas.push(...traducir(por, m).split(' ')); return '|'; });
  return [...new Set([...halladas, ...t.split(/[\s|]+/).filter((p) => !VACIAS.has(p) && !/^\d+$/.test(p))].filter(Boolean))];
}

// Otros nombres de un ejercicio que no salen de sus palabras, y a cuál se refiere un nombre sin equipo («Curl» → con barra).
const OTROS = {
  'b-press-banca': ['press pecho barra'], 'b-press-banca-mancuernas': ['press pecho mancuerna'], 'b-press-pecho-maquina': ['press banca maquina'], 'b-jalon-pecho': ['jalon abierto', 'jalon polea pecho'], 'b-remo-sentado-polea': ['remo polea', 'remo polea neutro'], 'b-remo-polea-una-mano': ['remo sentado polea unamano'],
  'b-dominadas-asistidas': ['dominada maquina'], 'b-jalon-supino': ['jalon supino cerrado'], 'b-jalon-neutro': ['jalon neutro cerrado'], 'b-remo-maquina': ['remo sentado maquina'],
  'b-press-hombro-mancuernas': ['press hombro militar mancuerna', 'press hombro sentado mancuerna'], 'b-press-hombro-maquina': ['press hombro militar maquina'], 'b-press-hombro-smith': ['press hombro militar smith'],
  'b-press-militar': ['press hombro barra', 'press hombro militar pie', 'press hombro militar sentado barra'],
  'b-extension-triceps-cuerda': ['extension triceps polea cuerda'], 'b-extension-sobre-cabeza': ['extension triceps cabeza sentado', 'extension triceps cabeza mancuerna dos'], 'b-triceps-polea-cabeza': ['extension triceps cabeza polea cuerda'],
  'b-press-cerrado': ['press cerrado triceps barra'], 'b-press-frances': ['pressfrances barraz', 'pressfrances acostado'],
  'b-hiperextension': ['lumbar banco', 'lumbar corporal'], 'b-pantorrilla-de-pie': ['pantorrilla maquina'], 'b-pantorrilla-prensa': ['pantorrilla prensa maquina'],
  'b-hip-thrust-maquina': ['puente maquina'], 'b-hip-thrust': ['puente barra'], 'b-zancada-mancuernas': ['zancada corporal'], 'b-bulgara-mancuernas': ['bulgara corporal'],
  'b-crunch-maquina': ['crunch maquina'], 'b-elevacion-piernas': ['elevacion piernas colgado'], 'b-rodillas-colgado': ['rodillas colgado barra'],
  'b-pajaros-maquina': ['pajaro maquina'], 'b-pajaros-mancuernas': ['pajaro mancuerna inclinado', 'pajaro sentado mancuerna'], 'b-abduccion-cadera': ['abduccion sentado maquina'], 'b-aductor-maquina': ['aduccion maquina', 'aduccion sentado maquina'],
  'b-curl-predicador': ['curl predicador maquina', 'curl predicador barra'], 'b-aperturas-inclinadas-mancuernas': ['apertura inclinado'], 'b-cruce-poleas': ['apertura polea', 'cruce polea pecho', 'cruce polea pie'],
  'b-peso-muerto': ['pesomuerto barra'], 'b-swing': ['swing pesarusa'], 'b-goblet': ['sentadilla goblet pesarusa'], 'b-curl-mancuernas': ['curl biceps sentado mancuerna', 'curl biceps pie mancuerna'], 'b-curl-barra': ['curl biceps pie barra'],
  'b-remo-landmine': ['remo landmine'], 'b-remo-smith': ['remo smith'], 'b-rumano-una-pierna': ['pesomuerto unapierna'], 'b-encogimientos': ['trapecio mancuerna'], 'b-encogimientos-barra': ['trapecio barra'], 'b-curl-polea': ['curl biceps polea cuerda', 'curl biceps polea pie'], 'b-remo-mancuerna': ['remo mancuerna'], 'b-remo-barra': ['remo inclinado barra', 'remo pie barra']
};
const PREFERIDO = ['b-press-banca', 'b-press-inclinado-barra', 'b-press-declinado-barra', 'b-press-militar', 'b-press-hombro-mancuernas', 'b-sentadilla-barra', 'b-peso-muerto', 'b-peso-muerto-rumano', 'b-remo-barra', 'b-curl-barra', 'b-curl-femoral-acostado',
  'b-elevaciones-laterales', 'b-frontal-mancuernas', 'b-pajaros-mancuernas', 'b-aperturas-mancuernas', 'b-zancada-mancuernas', 'b-zancada-atras-mancuernas', 'b-bulgara-mancuernas', 'b-hip-thrust', 'b-extension-triceps-polea', 'b-encogimientos', 'b-pantorrilla-de-pie',
  'b-crunch', 'b-abduccion-cadera', 'b-aductor-maquina', 'b-remo-menton-barra', 'b-pullover-mancuerna', 'b-prensa-piernas', 'b-subida-banco-mancuernas', 'b-press-frances', 'b-patada-triceps', 'b-patada-gluteo-polea', 'b-sentadilla-sumo-mancuerna',
  'b-press-pecho-maquina', 'b-hiperextension', 'b-extension-sobre-cabeza', 'b-piernas-acostado', 'b-rodillas-colgado', 'b-remo-t', 'b-curl-inverso', 'b-curl-muneca', 'b-press-suelo-mancuernas', 'b-dominadas', 'b-fondos', 'b-buenos-dias', 'b-curl-predicador', 'b-pantorrilla-sentado', 'b-pantorrilla-una-pierna', 'b-fondos-asistidos'];

/** Prepara el catálogo {id: {id, nombre, equipo, oculto}} para buscar en él muchas veces. */
export function indice(catalogo) {
  const fichas = [], cardio = {};
  for (const e of Object.values(catalogo)) {
    if (e.cardio) { if (!cardio[e.cardio] || !e.id.startsWith('c-')) cardio[e.cardio] = e.id; continue; }   // por su actividad, no por sus palabras: «Bicicleta» no debe acercarse a «Crunch bicicleta»
    const suyas = claves(e.nombre), tieneEquipo = suyas.some((p) => EQUIPO.has(p));
    if (!suyas.length) continue;
    if (!tieneEquipo && e.equipo && e.equipo !== 'otro') suyas.push(e.equipo);
    const lugar = PREFERIDO.indexOf(e.id);
    const extra = (lugar >= 0 ? 0.03 - lugar * 0.0001 : 0) - (e.oculto ? 0.01 : 0) + (e.id.startsWith('b-') ? 0 : 0.02);   // a igualdad, el de costumbre; y antes los que tú creaste
    [suyas, ...(OTROS[e.id] || []).map((o) => o.split(' '))].forEach((c, i) => fichas.push({ id: e.id, claves: new Set(c), total: c.reduce((s, x) => s + peso(x), 0), plano: plano(e.nombre), extra: extra - (i ? 0.015 : 0) }));
  }
  const conocidas = new Set(fichas.flatMap((f) => [...f.claves]));
  return { fichas, conocidas, cardio };
}

/**
 * El ejercicio que corresponde a un nombre: { id, seguro } o null si no está en el catálogo.
 * `seguro`: false cuando se parece pero conviene que la persona lo confirme.
 */
export function buscarEjercicio(ind, nombre) {
  const igual = plano(nombre), q = claves(nombre);
  const act = actividadDe(nombre);
  if (act && act !== 'otro' && ind.cardio[act]) return { id: ind.cardio[act], seguro: true };   // «Cardio» a secas suele ser el título de un apartado
  if (!igual || !q.length) return null;
  const exacto = ind.fichas.filter((f) => f.plano === igual).sort((a, b) => b.extra - a.extra)[0];
  if (exacto) return { id: exacto.id, seguro: true };
  const total = q.reduce((s, p) => s + peso(p), 0), equipo = q.filter((p) => EQUIPO.has(p)), raras = q.filter((p) => !ind.conocidas.has(p));
  let mejor = null;
  for (const f of ind.fichas) {
    let comun = 0;
    for (const p of q) if (f.claves.has(p)) comun += peso(p);
    if (!comun) continue;
    let puntos = 2 * comun / (total + f.total);
    // Con otro equipo es otro ejercicio («curl con polea» no es «curl con barra»)
    if (equipo.length && !equipo.some((p) => f.claves.has(p)) && [...f.claves].some((p) => EQUIPO.has(p))) puntos -= 0.18;
    puntos += f.extra;
    if (!mejor || puntos > mejor.puntos) mejor = { id: f.id, puntos };
  }
  if (!mejor || mejor.puntos < 0.72 || raras.length > 1) return null;
  if (raras.length && mejor.puntos < 0.8) return null;
  const vago = /^(press( de)? pecho|remo|curl)$/.test(igual);   // tan general que puede ser con barra, mancuernas o máquina
  return { id: mejor.id, seguro: mejor.puntos >= 0.84 && !raras.length && !vago };
}

/* ---------- Lo que no está en el catálogo ---------- */
const MUSCULO = [
  [/pantorrilla/, 'pantorrilla'], [/femoral|rumano|nordico|ghr|isquio|pesomuerto|buenosdias/, 'isquios'], [/gluteo|hipthrust|puente|abduccion|patadagluteo|pullthrough/, 'gluteo'], [/aduccion/, 'otro'],
  [/triceps|pressfrances|pressjm|presstate|fondo\b/, 'triceps'], [/muneca|antebrazo|granjero|colgarse/, 'antebrazo'], [/curl|biceps/, 'biceps'],
  [/sentadilla|prensa|cuadriceps|zancada|bulgara|subidabanco|trineo|pierna/, 'cuadriceps'], [/encogimiento|trapecio/, 'trapecio'],
  [/hombro|deltoide|lateral|frontal|pajaro|facepull|remomenton|rotacion|pushpress|arnold/, 'hombro'], [/remo|jalon|dominada|pullover|lumbar|espalda|dorsal|superman/, 'espalda'],
  [/crunch|plancha|abdom|ruedaabdominal|pallof|lenador|rodillas|girorruso|escalador|hollow|core|oblicuo|bichomuerto/, 'abdomen'], [/press|apertura|cruce|flexion|pecho|pectoral/, 'pecho']
];
/** Músculo y equipo probables de un ejercicio nuevo. La persona los puede cambiar. */
export function adivinar(nombre) {
  const c = claves(nombre), t = `${c.join(' ')} ${plano(nombre)}`;
  const equipo = c.includes('mancuerna') || /arnold/.test(t) ? 'mancuerna' : c.includes('polea') ? 'polea' : c.includes('maquina') || c.includes('smith') ? 'maquina' : c.includes('barra') || /pendlay|yates|landmine|barraz/.test(t) ? 'barra' : 'otro';
  return { grupo: (MUSCULO.find(([re]) => re.test(t)) || [0, 'otro'])[1], equipo };
}
