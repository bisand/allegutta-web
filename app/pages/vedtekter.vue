<template>
  <div class="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
    <h1 class="text-4xl font-semibold tracking-tight text-balance text-gray-900 dark:text-white" lang="nb">Vedtekter for Aksjespareklubben Allegutta</h1>
    <p class="mt-4 max-w-prose text-gray-700 dark:text-gray-300" lang="nb">Vedtatt 29. januar 2014, sist endret 22. desember 2021 av aksjespareklubbens leder.</p>
    <p v-if="locale !== 'no'" class="mt-2 text-gray-700 dark:text-gray-300">{{ $t('articles.norwegianOnly') }}</p>

    <div class="mt-10 gap-12 lg:grid lg:grid-cols-[16rem_1fr]" lang="nb">
      <nav class="mb-10 lg:mb-0" :aria-label="$t('articles.contents')">
        <ol class="panel p-3 text-sm sm:columns-2 lg:sticky lg:top-6 lg:columns-1">
          <li v-for="section in sections" :key="section.id">
            <a :href="`#${section.id}`" class="block rounded-sm px-2 py-1.5 text-gray-800 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700">{{ section.title }}</a>
          </li>
        </ol>
      </nav>

      <div class="article">
        <section id="navn">
          <h2>§ 1 Navn og registrering</h2>
          <p>
          Klubbens navn er "Aksjespareklubben Allegutta".
          Det opprettes aksjekonto i en eller flere banker med tilhørende VPS-konto
          </p>
        </section>

        <section id="formaal">
          <h2>§ 2 Formål</h2>
          <p>
          Klubbens formål er: å gi medlemmene innsikt og forståelse for
          aksjemarkedet og næringslivet for øvrig og å bidra til medlemmenes
          personlige sparing ved for deres felles regning å erverve og forvalte
          aksjer. Aksjespareklubben skal også være et sosialt nettverk.
          Med aksjer menes her aksjer, fond og børsnoterte fond som på anskaffelsestidspunktet
          er notert på Oslo Børs. - OBX, OSEBX og Euronext Growth. Det skal ikke handles i
          warrants eller derivater.
          </p>
          <p>
          Siden Aksjespareklubbens medlemmer kan være bundet av Kredittilsynets og
          Finansinspektionens til enhver tid gjeldende regler for egenhandel, gjelder de samme
          regler ved kjøp og salg. Dersom andre medlemmer er forhindret av interne regler som
          gjelder for ansatte i den bedriften medlemmet jobber, som for eksempel at de ikke har
          tillatelse til å investere i spesifikke selskap, så skal Aksjeklubben også overholde disse
          reglene.
          </p>
          <p>
          Aksjespareklubben skal basert på ovenstående ha en kjøp og behold (buy & hold)
          strategi. Aksjespareklubbens øvrige strategi vil i detalj fastsettes av medlemmene i
          fellesskap på medlemsmøter og spesifiseres i eget vedlegg. Vedlegg 1 -
          Investeringsstrategi. Det er ikke krav om 2/3 flertall for å gjøre endringer i vedlegg 1 -
          Investeringsstrategi.
          </p>
        </section>

        <section id="medlemskap">
          <h2>§ 3 Medlemskap</h2>
          <p>
          Kun personer over 18 år kan opptas som medlemmer. Nye medlemmer kan
          opptas såfremt 2/3 av de eksisterende medlemmer samtykker. Nye medlemmer skal
          legitimeres med kopi av gyldig ID, attestert av godkjent myndighet.
          Hvert medlem eier minst én (1) og ikke flere enn seksten (16) andeler (fra 01.01.22)
          Kun medlemmer kan eie andeler.
          </p>
          <p>
          Oversikt over medlemmene med angivelse av andelsfordeling og tillitsverv
          følger vedtektene som vedlegg A.
          </p>
        </section>

        <section id="kapital">
          <h2>§ 4 Kapital</h2>
          <p>
          Klubbens kapital er ved stiftelsen den 29. januar 2014 fordelt på 38 andeler à
          kr. 5.000. Hvert medlem skal innen 29. januar ha innbetalt sin(e) andel(er).
          Til kapitalen legges et kvartalsvis sparebeløp pr. andel som fastsettes
          årlig av årsmøtet med minst ¾-flertall. Sparebeløpet skal innbetales
          første gang innen 1. april 2014 og deretter innen den 1. i hvert
          kvartal. Pengene skal innbetales til den av leder angitte konto, p.t. bankkonto
          (kontonummeret er skjult her) som disponeres av aksjespareklubbens leder, som betaler inn til Aksjespareklubbens
          depotkonto så snart alle andelseiere har betalt inn til bankkonto.
          Kapitalen kan økes ved utstedelse av andeler til nye eller eksisterende
          medlemmer og reduseres ved uttreden eller delvis uttreden. Jfr. <a href="#uttreden">§ 11</a> og
          <a href="#delvisuttreden">§ 12</a>.
          </p>
        </section>

        <section id="inntekter">
          <h2>§ 5 Inntekter - utgifter</h2>
          <p>
          Alle utbytter, gevinster og andre inntekter skal tillegges kapitalen.
          Klubbens driftsutgifter og eventuelle tap dekkes av kapitalmidlene.
          </p>
        </section>

        <section id="organisasjon">
          <h2>§ 6 Organisasjon</h2>
          <h3>1. Årsmøte</h3>
          <p>
          Årsmøte skal avholdes årlig og innen utgangen av oktober. Styret
          innkaller til årsmøtet. Innkalling med saksdokumenter skal sendes
          medlemmene senest to uker før årsmøtet.
          </p>
          <p>
          Følgende saker skal behandles på årsmøtet:
          </p>
          <ol>
          <li>Styrets beretning</li>
          <li>Fastsettelse av resultatregnskap og balanse</li>
          <li>Revisors rapport</li>
          <li>Fastsettelse av sparebeløp i h.h.t. <a href="#kapital">§ 4</a>, 2. ledd</li>
          <li>Eventuelle vedtektsendringer</li>
          <li>Valg av leder, styre og revisor</li>
          </ol>
          <h3>2. Styret</h3>
          <p>
          Styret består av leder, samt 2 - 3 medlemmer.
          </p>
          <p>
          Styret velges for to år av gangen.
          </p>
          <p>
          Styret forestår den daglige ledelse og er ansvarlig for føring av
          klubbens regnskaper og protokoller. Styret plikter å ajourføre
          vedtektenes vedlegg A (jfr. <a href="#medlemskap">§ 3</a>), samt underrette bank- og
          fondsmeglerforbindelser om endringer i vedtektene, inkludert vedlegg A.
          </p>
          <h3>3. Medlemsmøter</h3>
          <p>
          Styret kan innkalle til medlemsmøte med tre dagers varsel.
          Møtene ledes av lederen, eller, i hans fravær, stedfortrederen.
          </p>
          <p>
          Avgjørelser om kjøp og salg av aksjer fattes på medlemsmøtene eller av
          andre retningslinjer gitt på sist avholdte medlemsmøte.
          </p>
          <p>
          Det kan ikke disponeres over mer enn det til enhver tid er dekning for i
          klubbens aktiva, jfr. <a href="#signaturansvar">§ 7</a>.
          </p>
          <p>
          Medlemsmøtet er beslutningsdyktig når ½-parten av medlemmene er
          representert. Medlemmer kan gi andre medlemmer fullmakt til å representere disse på
          medlemsmøtet, fullmakt gis ved å sende en mail til styrets leder, jfr. <a href="#votering">§ 9</a>.
          </p>
          <p>
          Møtet behandler spørsmål om opptak av nye medlemmer. Innkalling, med
          opplysninger om søkeren og hvor mange andeler vedkommende ønsker å
          tegne, skal i slike tilfeller sendes medlemmene senest to uker før
          møtet.
          </p>
        </section>

        <section id="signaturansvar">
          <h2>§ 7 Signaturansvar</h2>
          <p>
          Lederen forplikter klubben.
          </p>
          <p>
          Lederen er bundet av de instrukser hun/han mottar av medlemsmøtet og står
          personlig ansvarlig for tap hun/han måtte påføre klubben ved overtredelse av disse.
          </p>
          <p>
          Medlemmene hefter solidarisk for klubbens forpliktelser (jfr. Vedlegg A).
          </p>
        </section>

        <section id="vedtektsendringer">
          <h2>§ 8 Vedtektsendringer</h2>
          <p>
          Vedtektsendringer vedtas med årsmøtet med 2/3-dels flertall.
          </p>
        </section>

        <section id="votering">
          <h2>§ 9 Votering</h2>
          <p>
          Hvert medlem har én stemme, uavhengig av antall andeler. Ved stemmelikhet har leder dobbeltstemme.
          </p>
          <p>
          Et medlem kan la seg representere av fullmektig som selv er medlem av klubben.
          </p>
          <p>
          Alle stemmesaker avgjøres ved simpelt flertall blant de representerte
          medlemmene der ikke annet er bestemt.
          </p>
        </section>

        <section id="protokoll">
          <h2>§ 10 Protokoll</h2>
          <p>
          Det skal føres protokoll (referat) fra årsmøte, styremøter og medlemsmøter.
          Protokollen skal til enhver tid være tilgjengelig for klubbens medlemmer.
          </p>
        </section>

        <section id="uttreden">
          <h2>§ 11 Uttreden og eksklusjon - inntreden</h2>
          <h3>1. Uttreden</h3>
          <p>
          Uttreden skjer normalt pr. 31. desember og skal skriftlig meddeles
          styret innen 30. september.
          </p>
          <p>
          Den uttredendes andel(er) av aksjebeholdningen beregnes på grunnlag av
          markedsverdien pr. uttredelsesdato. Ved hel eller delvis uttreden etter
          mindre enn 12 måneder medlemskap trekkes 5% fra den uttredendes andel.
          Ved uttreden etter 12 - 24 måneders medlemskap trekkes 2,5% fra.
          </p>
          <p>
          Et medlem kan tre ut i løpet av året dersom vedkommendes andeler,
          rettigheter og plikter etter disse vedtekter, i sin helhet overdras til
          annet (andre) medlem(mer) (jfr. dog <a href="#medlemskap">§ 3</a>, 3. ledd) eller til en
          utenforstående som klubben godkjenner slik <a href="#medlemskap">§ 3</a>, 1. ledd bestemmer.
          Oppgjør i forbindelse med overdragelsen skjer mellom partene og er
          klubben uvedkommende.
          </p>
          <h3>2. Konkurs eller død</h3>
          <p>
          Kommer et medlem under konkursbehandling eller avgår ved døden, skal
          hans andel beregnes på grunnlag av siste omsetningskurs før konkurs-
          eller dødsdagen og utbetales boet. Boet kan, om de ønsker det,
          opprettholde medlemskapet frem til første årsskifte hvorpå uttreden
          skjer på ordinær måte.
          </p>
          <h3>3. Eksklusjon</h3>
          <p>
          Et medlem kan ekskluderes dersom 2/3 av samtlige medlemmer i
          medlemsmøtet stemmer for dette. Eksklusjonsforslaget må bekjentgjøres
          og begrunnes minst to uker før det skal behandles.
          Eksklusjon må begrunnes i alvorlige forsømmelser eller gjentatte brudd
          på forpliktelser etter disse vedtekter eller andre forhold som på
          lignende måte skader klubbens interesser. Eksklusjonen er effektiv fra
          den dag den besluttes.
          </p>
          <p>
          Ekskludert medlems andel fastsettes som det laveste av følgende to beløp:
          </p>
          <ol type="a">
          <li>medlemmets innbetalinger (startinnskudd og månedlige sparebeløp, ref. <a href="#kapital">§ 4</a>) eller</li>
          <li>90% av medlemmets andel vurdert slik denne paragraf bestemmer for
          uttreden. Uttredelsesdato tilsvarende eksklusjonsdato. Ekskludert
          medlems andel utbetales innen to uker.</li>
          </ol>
          <p>
          Begrunnes eksklusjonen i manglende innbetaling av det månedlige
          sparebeløp eller i at klubben på annen måte har et økonomisk krav på
          vedkommende, skal klubbens tilgodehavende fratrekkes andelen ved
          utbetaling.
          </p>
          <h3>4. Inntreden</h3>
          <p>
          Nytt medlem kan tre inn etter bestemmelsene i <a href="#medlemskap">§ 3</a>, 1. ledd, ref <a href="#organisasjon">§ 6.3</a>, 5. ledd.
          </p>
          <p>
          Det nye medlem foretar innbetaling som tilsvarer andelens verdi i h.h.t.
          klubbens regnskaper pr. 31. desember. Inntreden skjer pr. 1. januar.
          Andelen(e)s verdi skal innbetales umiddelbart etter avholdt årsmøte,
          senest innen utgangen av januar.
          </p>
          <p>
          Inntreden kan skje i løpet av året som følge av uttreden i h.h.t. denne
          paragrafs punkt 1, siste avsnitt.
          </p>
          <h3>5. Kostnader</h3>
          <p>
          Kostnader direkte knyttet til uttreden, eksklusjon og inntreden dekkes
          av det uttredende, ekskluderte eller inntredende medlem.
          </p>
        </section>

        <section id="delvisuttreden">
          <h2>§ 12 Delvis uttreden og inntreden</h2>
          <h3>1. Delvis uttreden</h3>
          <p>
          Et medlem kan kreve seg utløst for en eller flere av sine andeler, jfr.
          dog <a href="#medlemskap">§ 3</a>, 2. ledd. Ved delvis uttreden gjelder de samme frister og
          beregningsmåter som for uttreden, jfr. <a href="#uttreden">§ 11</a>.
          </p>
          <h3>2. Delvis inntreden</h3>
          <p>
          Et medlem kan tre inn med nye andeler (jfr. dog <a href="#medlemskap">§ 3</a>, 2. ledd) hver år 1.
          januar ved å innbetale andelen(e)s verdi i h.h.t. klubbens regnskaper
          pr. 31. desember det foregående år. Delvis inntreden krever ikke
          særskilt godkjennelse, men må skriftlig meddeles lederen innen 1.
          desember. Andelen(e)s verdi skal innbetales umiddelbart etter avholdt
          årsmøte, senest innen utgangen av april.
          </p>
          <h3>3. Kostnader</h3>
          <p>
          Kostnader direkte knyttet til delvis inn- eller uttreden dekkes av det
          delvis uttredende eller delvis inntredende medlem.
          </p>
        </section>

        <section id="opploesning">
          <h2>§ 13 Oppløsning</h2>
          <p>
          Oppløsning av klubben skal skje dersom minst 2/3 av samtlige medlemmer
          stemmer for det på et årsmøte der dette er satt på dagsorden i
          innkallelsen.
          </p>
        </section>

        <section>
          <h2>Vedlegg</h2>
          <p>Vedlegg 1 - Investeringsstrategi</p>
          <p>Vedlegg 2 - Medlemsoversikt</p>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const { locale } = useI18n()

const sections = [
  { id: 'navn', title: '§ 1 Navn og registrering' },
  { id: 'formaal', title: '§ 2 Formål' },
  { id: 'medlemskap', title: '§ 3 Medlemskap' },
  { id: 'kapital', title: '§ 4 Kapital' },
  { id: 'inntekter', title: '§ 5 Inntekter - utgifter' },
  { id: 'organisasjon', title: '§ 6 Organisasjon' },
  { id: 'signaturansvar', title: '§ 7 Signaturansvar' },
  { id: 'vedtektsendringer', title: '§ 8 Vedtektsendringer' },
  { id: 'votering', title: '§ 9 Votering' },
  { id: 'protokoll', title: '§ 10 Protokoll' },
  { id: 'uttreden', title: '§ 11 Uttreden og eksklusjon - inntreden' },
  { id: 'delvisuttreden', title: '§ 12 Delvis uttreden og inntreden' },
  { id: 'opploesning', title: '§ 13 Oppløsning' }
]

useHead({
  title: 'Vedtekter',
  meta: [{ name: 'description', content: 'Vedtekter for Aksjespareklubben Allegutta, vedtatt 29. januar 2014 og sist endret 22. desember 2021.' }]
})
</script>
