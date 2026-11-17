EU = "Europe"
NA = "North America"
LA = "Latin America & Caribbean"
ME = "Middle East & North Africa"
AF = "Sub-Saharan Africa"
SA = "South & Central Asia"
EA = "East & Southeast Asia"
OC = "Oceania"

REGIONS = [EU, NA, LA, ME, AF, SA, EA, OC]

_TERMS = {
    EU: """montenegrin, maltese, malta, sienese, west slavic, balkan, ibero-roman, transylvania,
        transylvanian, rumanian, scandinavian, corsican, serbo-croat, caucasian, france, french,
        england, english, british, united kingdom, great britain, scotland, scottish, wales, welsh,
        ireland, irish, germany, german, italy, italian, spain, spanish, catalan, portugal,
        portuguese, netherlands, the netherlands, dutch, netherlandish, south netherlandish,
        north netherlandish, south netherlands, north netherlands, southern netherlands, flemish,
        flanders, belgium, belgian, austria, austrian, austro-hungarian, switzerland, swiss,
        bohemia, bohemian, czech, czech republic, czechoslovakian, slovakia, slovakian, hungary,
        hungarian, poland, polish, russia, russian, ukraine, ukrainian, sweden, swedish, norway,
        norwegian, denmark, danish, finland, finnish, finish, iceland, icelandic, danish-icelandic,
        greece, greek, east greek, greek islands, helladic, minoan, mycenaean, aegean, cycladic,
        roman, late roman, etruscan, italic, frankish, langobardic, merovingian, visigothic,
        anglo-saxon, celtic, gaul, alamania, viking, byzantine, romania, romanian, bulgaria,
        bulgarian, albania, albanian, croatia, croatian, serbia, serbian, macedonia, macedonian,
        north macedonia, yugoslavian, kosovar, lithuania, lithuanian, latvia, latvian, estonia,
        estonian, georgia, georgian, armenia, armenian, azerbaijan, alsatian, venetian, tuscany,
        european, western european, central european, northern european, continental, scythian,
        thracian, iberian, sardinian, franco-netherlandish, dutch british, georgian-french""",
    NA: """north america, alaska, greenlandish, united states, usa, american, native american, canada,
        canadian, inuit, kinngait, first nation, greenland, greenlandic, greenlandic-inuit, inuit nunangat,
        new mexico, mexican american, anglo-american""",
    LA: """martinique, martinican, ecuadorean, mexico, mexican, peru, peruvian, african peruvian,
        colombia, colombian, costa rica, costa rican, bolivia, bolivian, ecuador, ecuadorian,
        guatemala, guatemalan, panama, panamanian, brazil, brazilian, chile, chilean, argentina,
        argentinian, argentine, cuba, cuban, spanish-cuban, dominican republic, dominican,
        puerto rico, puerto rican, venezuela, venezuelan, uruguay, uruguayan, uruguyan, paraguay,
        suriname, guyana, haiti, haitian, nicaragua, nicaraguan, saint lucian, honduras,
        el salvador, jamaica, moche, paracas, chimú, chimu, vicús, nasca, nazca, inca, aymara,
        wari, maya, mezcala, mexica, aztec, ica, olmec, colima, atlantic watershed, chancay,
        chavín, tiwanaku, huastec, zapotec, mixtec, teotihuacan, taíno, calima, quimbaya, tairona,
        diquís, coclé, jalisco, nayarit, veracruz, recuay, lambayeque, sicán, chorrera, valdivia,
        tolima, nariño, gran nicoya, central american, andean""",
    ME: """edomite, israelite, moabite, ammonite, egypt, egyptian, byzantine egypt, coptic, nubia,
        nubian, iran, iranian, persian, sasanian, parthian, achaemenid, seleucid, elamite, turkey,
        turkish, anatolia, anatolian, lydian, phrygian, hittite, urartian, syria, syrian, iraq,
        iraqi, assyrian, babylonian, assyro-babylonian, sumerian, neo-sumerian, akkadian, mitanni,
        old assyrian trading colony, mesopotamia, mesopotamian, phoenician, levantine, canaanite,
        ghassulian, israel, israeli, palestine, palestinian, palestinian-lebanese, lebanon,
        lebanese, jordan, arabia, arabian, saudi arabia, yemen, kuwait, kuwaiti, oman, morocco,
        moroccan, algeria, algerian, tunisia, tunisian, libya, libyan, cyprus, cypriot, islamic,
        eastern islamic lands, crusader, sudan, hurrian, nabataean, ottoman""",
    AF: """mauritania, chad, somalia, malawi, eswatini, swaziland, namibia, burundi, guinea-bissau,
        republic of guinea-bissau, congolese, côte d’ivoire, nigeria, nigerian, mali, malian,
        côte d'ivoire, ivory coast, ivorian, cameroon, republic of cameroon, cameroonian, ghana,
        ghanaian, benin, republic of benin, burkina faso, burkinabe, gabon,
        democratic republic of the congo, republic of the congo, congo, liberia, sierra leone,
        ethiopia, ethiopian, angola, south africa, south african, senegal, senegalese, tanzania,
        madagascar, malagasy, togo, togolese, kenya, kenyan, uganda, guinea, niger, rwanda,
        zimbabwe, mozambique, zambia, african, africa, yoruba, edo, kuba, dogon, fon, baule,
        baoulé, bamana, senufo, dan, akan, luba, kongo, chokwe, fang, igbo, asante, lobi, mende,
        songye, bwa, mossi, hemba, teke, yaka, pende, makonde, zulu, kota""",
    SA: """indus, harappan, bhutan, bhutanese, bengal, west bengal, kashmir, indo-persian, india,
        indian, pakistan, pakistani, bangladesh, bangladeshi, nepal, nepalese, sri lanka,
        sri lankan, afghanistan, afghan, gandhara, bactria,
        bactria-margiana archaeological complex, central asia, uzbekistan, turkmenistan,
        tajikistan, kyrgyzstan, kazakhstan, sogdian, kushan, mughal""",
    EA: """timor-leste, democratic republic of timor-leste, republic of timor-leste, east timor,
        balinese, madurese, burma, dyak, taiwanese, china, chinese, japan, japanese, korea, korean,
        south korean, tibet, tibetan, mongolia, mongolian, taiwan, indonesia, indonesian, javanese,
        sumatran, bornean, borneo, iban, toba batak, batak, thailand, thai, vietnam, vietnamese,
        cambodia, cambodian, khmer, myanmar, burmese, philippines, philippine,
        republic of the philippines, malaysia, malaysian, malayan, laos, hmong, japanese-american,
        hmong-american""",
    OC: """hawai'i, cook islands, norfolk island, palau, republic of palau,
        federated states of micronesia, micronesia, kiribati, republic of kiribati, mangareva,
        wallis and futuna territory, oceanic, papua new guinea, new guinea, solomon islands,
        vanuatu, fiji, new zealand, new zealander, new caledonia, nauru, samoa, samoan, tonga,
        marquesas islands, french polynesia, republic of the marshall islands, australia,
        australian, hawaii, hawaiian, maori, melanesian, polynesian, micronesian, kwoma, asmat,
        iatmul, abelam, sepik, admiralty islands, tahiti, easter island, rapa nui""",
}

def _build():
    lookup = {}
    for region, block in _TERMS.items():
        for term in block.split(","):
            term = " ".join(term.split()).lower()
            if term:
                lookup.setdefault(term, region)
    return lookup


TERM_TO_REGION = _build()

# Department fallback, used only when no text field gives a region. Departments that contain multiple regions are ommited.
DEPARTMENT_TO_REGION = {
    "Egyptian Art": ME,
    "Ancient West Asian Art": ME,
    "Ancient Near Eastern Art": ME,
    "Greek and Roman Art": EU,
    "The American Wing": NA,
    "European Paintings": EU,
    "European Sculpture and Decorative Arts": EU,
    "Medieval Art": EU,
    "The Cloisters": EU,
    "Islamic Art": ME,
}

# Region country codes, for comparisons to Our World in Data
_ISO3 = {
    EU: """ALB AND AUT BLR BEL BIH BGR HRV CZE DNK EST FIN FRA DEU GRC HUN ISL IRL ITA LVA LIE LTU
        LUX MLT MDA MCO MNE NLD MKD NOR POL PRT ROU RUS SMR SRB SVK SVN ESP SWE CHE UKR GBR VAT
        OWID_KOS XKX ARM AZE GEO FRO GIB IMN JEY GGY ALA SJM""",
    NA: "USA CAN GRL BMU SPM",
    LA: """MEX GTM BLZ HND SLV NIC CRI PAN CUB HTI DOM JAM BHS BRB TTO PRI ATG DMA GRD KNA LCA VCT
        ABW CUW SXM BES VGB VIR CYM TCA AIA MSR MTQ GLP BLM MAF COL VEN GUY SUR GUF ECU PER BOL
        BRA PRY URY ARG CHL FLK""",
    ME: "MAR ESH DZA TUN LBY EGY SDN ISR PSE LBN JOR SYR IRQ IRN SAU YEM OMN ARE QAT KWT BHR TUR CYP",
    AF: """MRT MLI NER TCD SEN GMB GNB GIN SLE LBR CIV BFA GHA TGO BEN NGA CMR CAF SSD ETH ERI DJI
        SOM KEN UGA RWA BDI TZA COD COG GAB GNQ STP AGO ZMB MWI MOZ ZWE BWA NAM ZAF LSO SWZ MDG
        MUS COM SYC CPV REU MYT SHN""",
    SA: "IND PAK BGD NPL BTN LKA MDV AFG KAZ UZB TKM KGZ TJK",
    EA: "CHN HKG MAC TWN MNG PRK KOR JPN MMR THA LAO VNM KHM MYS SGP IDN PHL TLS BRN",
    OC: """AUS NZL PNG FJI SLB VUT NCL PYF WSM TON KIR FSM MHL PLW NRU TUV COK NIU WLF ASM GUM MNP
        NFK TKL PCN""",
}
CODE_TO_REGION = {code: region for region, block in _ISO3.items() for code in block.split()}