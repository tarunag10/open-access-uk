# NHS and related complaints source register

Reviewed 28 December 2026. The tools cover NHS complaints in England. The following sources inform the changes; they do not establish rules for every other jurisdiction or every complaint type.

- [2009 Regulations, regulation 13](https://www.legislation.gov.uk/uksi/2009/309/regulation/13): generally acknowledgement no later than three working days after receipt; offer a discussion about handling and likely response period; if the offer is declined, determine the period and notify it in writing.
- [2009 Regulations, regulation 14](https://www.legislation.gov.uk/uksi/2009/309/regulation/14): speedy and efficient investigation; updates; written response; six-month relevant period or longer period agreed before expiry; written notification and explanation of delay and subsequent response as soon as reasonably practicable. The six-month date is a review marker for the notification duty, not an unconditional final-response deadline.
- [2009 Regulations, regulation 12](https://www.legislation.gov.uk/uksi/2009/309/regulation/12): 12-month complaint submission period from the incident or later awareness and the provision for extensions in qualifying circumstances.
- [NHS England complaints guidance](https://www.england.nhs.uk/contact-us/feedback-and-complaints/complaint/): informal PALS, formal process, no general fixed response period, and ombudsman route.
- [Ombudsman, before complaining](https://www.ombudsman.org.uk/making-complaint/complaints-about-nhs-england/what-do-you-come-us): complaint normally within 12 months of awareness, discretion for delay and contact if an organisation misses its stated timeframe.
- [DWP decision-making guidance](https://www.gov.uk/government/uploads/system/uploads/attachment_data/file/471239/adma3.pdf): no fixed time limit for mandatory reconsideration. [GOV.UK appeal guidance](https://www.gov.uk/mandatory-reconsideration/if-you-disagree-with-the-outcome) links the ordinary tribunal appeal period to the notice, not the initial decision.
- [Housing Ombudsman complaint handling](https://www.housing-ombudsman.org.uk/decisions/london-borough-of-hackney-202348222/): stage response times depend on the applicable code and actual acknowledgements.
- [ICO internal reviews](https://ico.org.uk/for-the-public/official-information/what-to-do-if-you-are-dissatisfied-with-the-response): reviews and ICO escalation depend on actual requests and responses.

## Data and migration

Old tracker entries retain their sent dates; no receipt date is inferred. Users can enter and edit confirmed dates. Existing cascade records preserve prior generated steps in `legacyCascade`, while the active timeline retains only the initial recorded event. This conversion is applied on read and import, and saved when the collection is next saved. JSON exports include the original steps. Earlier exported calendar files are separate files and cannot be recalled or amended automatically.

The cascade intentionally withholds later dates across NHS, FOI, housing, benefits and parking until an event-specific workflow is implemented and verified. It does not calculate full replacement workflows for those areas. Manually recorded dates and reminders require verification. The three-working-day calculation is withheld when bank-holiday year coverage is unavailable.

## Event-based cascade implementation

The cascade accepts actual triggering dates for FOI requests and internal reviews; formal NHS complaints; Housing Ombudsman Code stage 1 and 2 acknowledgements and responses; and benefits decisions and mandatory reconsideration notices. Calculated dates remain conditional on scope, exceptions and extensions described in each result. Completion requires an entered event. Parking notices vary by scheme and jurisdiction, so the workflow records the notice and an optional user-selected reminder rather than inventing a universal appeal period. Working-day calculations stop when bank-holiday coverage is unavailable.
