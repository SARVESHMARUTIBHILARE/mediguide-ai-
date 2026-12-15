// Human Disease Knowledge commands for MediGuide AI. Educational only: no diagnosis, no medicines or doses.
// diseaseCommand(text) returns {md, chips} when it handled a /command, else null.
(function(){
const CATS={
'Blood diseases':'Leukemia,Lymphoma,Multiple myeloma,Anemia,Thalassemia,Hemophilia,Sickle cell disease',
'Cancers':'Lung cancer,Breast cancer,Brain cancer,Liver cancer,Skin cancer,Bone cancer,Stomach cancer,Pancreatic cancer,Colon cancer,Kidney cancer,Ovarian cancer,Prostate cancer,Thyroid cancer',
'Brain and nervous system diseases':"Alzheimer's disease,Parkinson's disease,Epilepsy,Multiple sclerosis,Meningitis,Migraine",
'Heart diseases':'Coronary artery disease,Heart failure,Arrhythmia,Cardiomyopathy,Congenital heart disease',
'Lung diseases':'Asthma,COPD,Pneumonia,Tuberculosis,Pulmonary fibrosis',
'Kidney diseases':'Chronic kidney disease,Kidney stones,Kidney infection,Polycystic kidney disease',
'Liver diseases':'Hepatitis,Cirrhosis,Fatty liver disease,Liver failure',
'Genetic diseases':"Down syndrome,Cystic fibrosis,Huntington's disease,Muscular dystrophy",
'Autoimmune diseases':"Lupus,Rheumatoid arthritis,Psoriasis,Hashimoto's disease,Type 1 diabetes",
'Infectious diseases':'Dengue,Malaria,Typhoid,Influenza,HIV,COVID-19',
'Digestive diseases':"Crohn's disease,Ulcerative colitis,Gastritis,Celiac disease,Pancreatitis",
'Skin diseases':'Eczema,Acne,Psoriasis,Vitiligo,Dermatitis',
'Bone and joint diseases':'Osteoporosis,Arthritis,Osteomyelitis,Scoliosis',
'Hormonal diseases':"Diabetes,Hypothyroidism,Hyperthyroidism,Cushing's syndrome",
'Eye diseases':'Glaucoma,Cataracts,Macular degeneration,Conjunctivitis',
'Ear diseases':'Hearing loss,Tinnitus,Otitis media',
'Mental health conditions':'Depression,Anxiety disorders,Bipolar disorder,OCD,Schizophrenia',
'Reproductive health conditions':'Endometriosis,PCOS,Uterine fibroids,Infertility',
'Rare diseases':"Progeria,Gaucher disease,Fabry disease,Wilson's disease",
'Nutritional disorders':'Vitamin deficiencies,Malnutrition,Iron deficiency'};
for(const k in CATS)CATS[k]=CATS[k].split(',');
// Detailed offline entries. Fields: name|category|description|causes|symptoms|organs|tests|treatment|prevention|complications|seek help
const D=`Diabetes|Hormonal diseases|A long-term condition in which blood sugar stays too high because the body makes too little insulin or cannot use it well.|Type 1: autoimmune loss of insulin-making cells. Type 2: insulin resistance linked to excess weight, inactivity, family history, age.|Increased thirst and urination; tiredness; blurred vision; slow-healing wounds; unplanned weight loss.|Pancreas, blood vessels, kidneys, eyes, nerves, heart.|Fasting glucose, HbA1c, oral glucose tolerance test.|Healthy eating, physical activity, weight management, glucose monitoring, and medicines or insulin as decided by a doctor.|Healthy weight, regular activity, balanced diet, no tobacco, screening if at risk (prevents or delays type 2).|Heart disease, stroke, kidney damage, nerve damage, eye damage, foot ulcers.|Very high thirst/urination, vomiting, confusion, fruity breath, or very high or low readings.
Asthma|Lung diseases|A chronic condition where the airways become inflamed and narrow, causing episodes of breathlessness.|Allergens, smoke, pollution, cold air, infections, exercise, family history.|Wheezing, cough (often at night), chest tightness, shortness of breath.|Airways (bronchi), lungs.|Spirometry, peak flow, allergy tests.|Identifying triggers, an action plan from a doctor, reliever and controller treatments prescribed by a doctor.|Avoid triggers and smoke, keep vaccinations current, follow the action plan.|Severe attacks, sleep and activity limits, permanent airway changes if poorly controlled.|Trouble speaking, blue lips, no relief from usual treatment: emergency care now.
Tuberculosis|Lung diseases|A bacterial infection (Mycobacterium tuberculosis) that mainly affects the lungs and spreads through the air.|Close contact with an infectious person; weak immunity, HIV, malnutrition, diabetes, crowded living.|Cough over 2 weeks, fever, night sweats, weight loss, tiredness, sometimes blood in sputum.|Lungs; also lymph nodes, bones, brain, kidneys.|Sputum tests (smear, molecular), chest X-ray, skin or blood test for infection.|A long, supervised course of combined anti-TB medicines under a health programme. Never self-treat or stop early.|BCG vaccine in children, early treatment of cases, ventilation, contact screening, good nutrition.|Lung damage, spread to other organs, drug-resistant TB if treatment is incomplete.|Cough over 2 weeks, fever with weight loss, or coughing blood.
Dengue|Infectious diseases|A mosquito-borne viral illness spread by Aedes mosquitoes.|Dengue virus; breeding water near homes, monsoon season, tropical areas.|High fever, severe headache, pain behind the eyes, muscle and joint pain, rash, nausea.|Blood, liver, blood vessels.|NS1 antigen test, dengue antibody tests, blood counts.|Rest, plenty of fluids, monitoring of platelets and symptoms; hospital care for severe cases. Avoid self-medicating with pain relievers that raise bleeding risk unless a doctor advises.|Remove standing water, nets, repellent, screens, long sleeves.|Severe dengue: bleeding, shock, organ damage.|Severe belly pain, repeated vomiting, bleeding, drowsiness, cold skin: urgent hospital care.
Malaria|Infectious diseases|A parasite infection (Plasmodium) spread by Anopheles mosquito bites.|Mosquito bites in endemic areas; travel without protection.|Fever with chills, sweats, headache, body aches, vomiting.|Blood, liver, spleen, brain (severe cases).|Rapid diagnostic test, blood smear microscopy.|Antimalarial treatment chosen by a doctor according to parasite type and area.|Nets, repellents, mosquito control, preventive medicines for travellers as advised by a clinician.|Severe anemia, cerebral malaria, organ failure.|Any fever after time in a malaria area, or confusion, fits, or breathing trouble.
Typhoid|Infectious diseases|A bacterial infection (Salmonella Typhi) spread by contaminated food and water.|Unsafe water, poor sanitation, unwashed food, carriers.|Prolonged fever, weakness, belly pain, constipation or diarrhoea, headache.|Intestines, liver, spleen, blood.|Blood culture, stool culture, serology (limited accuracy).|Antibiotics decided by a doctor after testing, fluids and rest.|Typhoid vaccine, safe water, handwashing, food hygiene.|Intestinal bleeding or perforation, relapse.|Fever lasting several days, severe belly pain, or black stools.
Anemia|Blood diseases|A condition with too few red blood cells or too little haemoglobin to carry oxygen.|Iron, B12 or folate deficiency, blood loss, chronic disease, inherited disorders.|Tiredness, pale skin, breathlessness, dizziness, fast heartbeat.|Blood, bone marrow, heart (strain).|Complete blood count, iron studies, B12/folate levels.|Treat the cause; diet changes and supplements only as advised by a doctor; transfusion in severe cases.|Balanced diet with iron and vitamins, treat worms and heavy periods.|Heart strain, pregnancy complications, poor growth.|Chest pain, fainting, severe breathlessness, or fatigue that does not improve.
Thalassemia|Blood diseases|An inherited blood disorder that reduces normal haemoglobin.|Inherited gene changes from parents.|Pale skin, fatigue, slow growth, bone changes, jaundice.|Blood, bone marrow, spleen, liver, heart.|Blood count, haemoglobin electrophoresis, genetic tests.|Regular monitoring, transfusions, iron-chelation, and in selected cases stem cell transplant.|Carrier screening and genetic counselling before pregnancy.|Iron overload, heart and liver problems, bone deformities.|Increasing weakness, fever, or missed transfusion schedule.
Epilepsy|Brain and nervous system diseases|A brain condition causing repeated unprovoked seizures.|Brain injury, stroke, infection, genetic causes, often unknown.|Seizures, brief loss of awareness, jerking movements, staring spells.|Brain.|EEG, MRI or CT, blood tests.|Seizure-control treatment plan from a neurologist; sometimes surgery or devices.|Head protection, treat infections, avoid known triggers.|Injury during seizures, status epilepticus, mood problems.|Seizure over 5 minutes, repeated seizures, first seizure, or injury.
Migraine|Brain and nervous system diseases|A recurring headache disorder, often one-sided and throbbing, with sensitivity to light or sound.|Genetic tendency; triggers such as stress, sleep change, hormones, certain foods.|Throbbing headache, nausea, light/sound sensitivity, sometimes aura.|Brain, blood vessels, nerves.|Mainly clinical history; imaging if red flags.|Trigger management, rest, treatments chosen by a doctor.|Regular sleep, hydration, stress care, headache diary.|Chronic migraine, medication-overuse headache.|Sudden worst headache, weakness, speech or vision loss, or headache with fever and stiff neck.
Hepatitis|Liver diseases|Inflammation of the liver, often caused by viruses (A, B, C, D, E), alcohol or toxins.|Contaminated food/water (A, E), blood or body fluids (B, C), alcohol, drugs.|Yellow skin or eyes, dark urine, tiredness, nausea, belly pain.|Liver.|Liver function tests, viral hepatitis panels, ultrasound.|Rest and supportive care for acute types; antiviral care for B and C under specialist guidance.|Vaccines for A and B, safe water, safe injections, limiting alcohol.|Cirrhosis, liver failure, liver cancer.|Jaundice, vomiting, confusion, or bleeding.
Depression|Mental health conditions|A common mood condition with persistent low mood or loss of interest that affects daily life.|Mix of biology, stress, loss, illness, family history.|Sadness, loss of interest, sleep and appetite change, poor concentration, hopelessness.|Brain (mood and thinking).|Clinical interview and screening questionnaires; checks for medical causes.|Talking therapies, lifestyle support, and medicines when a clinician advises.|Social support, sleep, activity, early help.|Work or study problems, substance use, risk of self-harm.|Symptoms over 2 weeks, or any thoughts of self-harm: contact a doctor or emergency services (India: 112; Tele-MANAS 14416).
Breast cancer|Cancers|Cancer that begins in breast cells.|Age, family history, BRCA gene changes, hormones, alcohol, obesity.|A new lump, skin or nipple change, breast pain or discharge.|Breast, lymph nodes; may spread to bone, lungs, liver, brain.|Clinical exam, mammogram, ultrasound, biopsy.|Surgery, radiotherapy, chemotherapy, hormone or targeted therapy, based on stage.|Healthy weight, activity, limit alcohol, screening, breast awareness.|Spread to other organs, recurrence.|Any new lump or change; see a doctor promptly.
Lung cancer|Cancers|Cancer starting in the lungs, strongly linked to tobacco.|Smoking, second-hand smoke, radon, air pollution, asbestos.|Persistent cough, coughing blood, chest pain, breathlessness, weight loss.|Lungs; can spread to brain, bone, liver.|Chest X-ray, CT scan, biopsy, molecular tests.|Surgery, radiotherapy, chemotherapy, targeted and immune therapies by stage.|Do not smoke, avoid smoke and pollutants, screening where advised.|Spread, fluid around lungs, breathing failure.|Cough over 3 weeks, blood in sputum, or unexplained weight loss.
Coronary artery disease|Heart diseases|Narrowing of the heart's arteries by fatty plaque, reducing blood flow to the heart.|High blood pressure, high cholesterol, smoking, diabetes, inactivity, family history.|Chest pressure on effort, breathlessness, tiredness; sometimes none until a heart attack.|Heart, coronary arteries.|ECG, stress test, echocardiogram, blood tests, angiography.|Lifestyle change, medicines prescribed by a cardiologist, stents or bypass surgery when needed.|No tobacco, balanced diet, activity, control of pressure, sugar and cholesterol.|Heart attack, heart failure, arrhythmia.|Chest pain lasting over a few minutes, spreading to arm or jaw, sweating: call 112 or 108 now.
Chronic kidney disease|Kidney diseases|Gradual loss of kidney function over months or years.|Diabetes, high blood pressure, glomerular disease, repeated infections, blocked urine flow.|Often none early; swelling, tiredness, foamy urine, reduced urine, itching.|Kidneys, heart, bones, blood.|eGFR and creatinine, urine albumin, ultrasound.|Control of causes, diet and fluid advice, dialysis or transplant in advanced stages.|Control blood pressure and sugar, avoid unnecessary painkillers, regular checks.|Kidney failure, heart disease, anemia, bone disease.|Swelling, very little urine, breathlessness, or confusion.`.split('\n').map(l=>{const f=l.split('|');return{n:f[0],c:f[1],d:f[2],cause:f[3],sym:f[4],org:f[5],test:f[6],tx:f[7],prev:f[8],comp:f[9],seek:f[10]}});
const FULL=Object.values(CATS).flat();
const norm=s=>s.toLowerCase().replace(/[’]/g,"'").replace(/[^a-z0-9' ]/g,' ').replace(/\s+/g,' ').trim();
const find=n=>{n=norm(n);return D.find(x=>norm(x.n)===n)||D.find(x=>norm(x.n).includes(n)||n.includes(norm(x.n)))};
const catOf=n=>Object.keys(CATS).find(k=>CATS[k].some(x=>norm(x)===norm(n)||norm(x).includes(norm(n))));
const match=n=>FULL.find(x=>norm(x)===norm(n))||FULL.find(x=>norm(x).includes(norm(n))&&norm(n).length>2);
const E=encodeURIComponent;
const refs=n=>`[WHO](https://www.who.int/search?query=${E(n)}) · [NIH](https://search.nih.gov/search?affiliate=nih&query=${E(n)}) · [CDC](https://search.cdc.gov/search/?query=${E(n)}) · [NHS](https://www.nhs.uk/search/results?q=${E(n)})`;
const NOTE='\n\n*Educational information only, not a diagnosis. It does not replace a doctor. In an emergency call 112 or 108.*';
const hasKey=()=>{try{return !!JSON.parse(localStorage.getItem('mediguide-ai-settings')||'{}').key}catch{return false}};
const list=a=>a.map(x=>'- '+x).join('\n');
function card(x){return `## ${x.n}\n**Category:** ${x.c}\n\n**Description:** ${x.d}\n\n**Main causes and risk factors:** ${x.cause}\n\n**Common symptoms:** ${x.sym}\n\n**Organs affected:** ${x.org}\n\n**Diagnostic tests:** ${x.test}\n\n**General treatment options:** ${x.tx}\n\n**Prevention and risk reduction:** ${x.prev}\n\n**Possible complications:** ${x.comp}\n\n**When to seek medical attention:** ${x.seek}\n\n**Reliable references:** ${refs(x.n)}`+NOTE}
function stub(n,c){return `## ${n}\n**Category:** ${c}\n\nA detailed offline entry for this condition is not included yet, so I will not guess its causes, symptoms or treatment. For full information see: ${refs(n)}\n\nAdd a Claude API key in Settings to get the complete 12-point summary here.\n\nSee a doctor for any symptoms or concerns about ${n}.`+NOTE}
const tableOf=(h,rows)=>'| '+h.join(' | ')+' |\n|'+h.map(()=>' --- |').join('')+'\n'+rows.map(r=>'| '+r.join(' | ')+' |').join('\n');
const CMDS=['/disease [name]','/search [keyword]','/category [name]','/compare [d1] [d2]','/symptoms [symptom]','/cancer','/blood-diseases','/rare-diseases','/all-diseases'];
const chips=a=>({chips:a});
function diseaseCommand(t){
  const m=t.trim().match(/^\/([a-z-]+)\s*(.*)$/i);if(!m)return null;
  const cmd=m[1].toLowerCase(),arg=m[2].trim();
  const showCat=k=>({md:`**${k}** (${CATS[k].length})\n\n`+list(CATS[k].map(x=>find(x)?`${x} (detailed)`:x))+'\n\nType `/disease name` to learn more.'+NOTE,chips:CATS[k].slice(0,4).map(x=>'/disease '+x)});
  if(cmd==='disease'){
    if(!arg)return{md:'Type `/disease` followed by a name, for example `/disease dengue`.\n\nCommands:\n'+list(CMDS.map(c=>'`'+c+'`'))};
    const d=find(arg);if(d)return{md:card(d),chips:['/compare '+d.n+' '+(D.find(x=>x!==d&&x.c===d.c)||D[0]).n,'/category '+d.c]};
    const n=match(arg);if(n)return hasKey()?null:{md:stub(n,catOf(n))};
    if(hasKey())return null;
    return{md:`I do not have "${arg}" in my disease list, so I will not guess. Try \`/search ${arg.split(' ')[0]}\` or \`/all-diseases\`, or check ${refs(arg)}.`+NOTE};
  }
  if(cmd==='search'){
    if(!arg)return{md:'Type `/search` and a keyword, for example `/search kidney`.'};
    const q=norm(arg);
    const hits=[...new Set([...FULL.filter(x=>norm(x).includes(q)),...D.filter(x=>norm(x.d+' '+x.org+' '+x.c).includes(q)).map(x=>x.n)])];
    return hits.length?{md:`**${hits.length} match(es) for "${arg}"**\n\n`+list(hits.map(x=>`${x} · ${catOf(x)||''}`))+NOTE,chips:hits.slice(0,4).map(x=>'/disease '+x)}:{md:`No match for "${arg}". Try a shorter word, or \`/all-diseases\`.`};
  }
  if(cmd==='category'){
    const k=Object.keys(CATS).find(x=>norm(x).includes(norm(arg))&&arg);
    return k?showCat(k):{md:'Categories:\n'+list(Object.keys(CATS).map(k=>`${k} (${CATS[k].length})`))+'\n\nType `/category blood` for example.',chips:['/cancer','/blood-diseases','/rare-diseases']};
  }
  if(cmd==='cancer')return showCat('Cancers');
  if(cmd==='blood-diseases')return showCat('Blood diseases');
  if(cmd==='rare-diseases')return showCat('Rare diseases');
  if(cmd==='all-diseases')return{md:`**Disease catalogue: ${Object.keys(CATS).length} categories, ${FULL.length} conditions** (${D.length} with full offline details)\n\n`+Object.keys(CATS).map(k=>`**${k}:** ${CATS[k].join(', ')}`).join('\n\n')+NOTE};
  if(cmd==='compare'){
    const parts=arg.split(/\s+(?:vs\.?|and|versus)\s+|\s*,\s*/i).map(s=>s.trim()).filter(Boolean);
    let names=parts;
    if(parts.length<2){const hit=D.filter(x=>norm(arg).includes(norm(x.n)));names=hit.length>=2?hit.map(x=>x.n):[];}
    if(names.length<2)return{md:'Type `/compare` with two diseases separated by "vs" or a comma, for example `/compare dengue vs malaria`.'};
    const [a,b]=names.slice(0,2).map(find);
    if(!a||!b)return{md:`I only have full details for these: ${D.map(x=>x.n).join(', ')}. Use two of them, or check ${refs(names.join(' '))}.`};
    const F=[['Category','c'],['Description','d'],['Causes','cause'],['Symptoms','sym'],['Organs','org'],['Tests','test'],['Treatment','tx'],['Prevention','prev'],['Complications','comp'],['Seek help','seek']];
    return{md:tableOf(['',a.n,b.n],F.map(([l,k])=>[l,a[k],b[k]]))+`\n\n**References:** ${refs(a.n)} · ${refs(b.n)}`+NOTE};
  }
  if(cmd==='symptoms'){
    if(!arg)return{md:'Type `/symptoms` and a symptom, for example `/symptoms fever`.'};
    const q=norm(arg),hits=D.filter(x=>norm(x.sym).includes(q));
    if(!hits.length)return{md:`I have no listed condition with "${arg}" as a common symptom, so I will not guess. Many different problems can cause it: see a doctor, or check ${refs(arg)}.`+NOTE};
    return{md:`**Conditions in my list that can include "${arg}"** (many other causes exist; this is not a diagnosis, and having a symptom does not mean you have any of these):\n\n`+list(hits.map(x=>`${x.n} (${x.c})`))+`\n\nA doctor can tell what is causing a symptom. Seek care sooner if it is severe, sudden or getting worse.`+NOTE,chips:hits.slice(0,4).map(x=>'/disease '+x.n)};
  }
  return null;
}
window.diseaseCommand=diseaseCommand;
window.DISEASE_PROMPT='When asked about a disease or a /disease, /search, /category, /compare, /symptoms, /cancer, /blood-diseases, /rare-diseases or /all-diseases command, reply with: disease name, category, short description, main causes and risk factors, common symptoms, organs affected, diagnostic tests, general treatment options (no medicine names for a person, no doses), prevention, complications, when to seek medical attention, and reliable references (WHO, NIH, CDC, NHS). Give educational information only, never a diagnosis, never say a person has a disease because of symptoms, and flag uncertain or incomplete information. Categories: '+Object.keys(CATS).join('; ')+'.';
})();
