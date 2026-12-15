// Symptom words -> department. This routes to a doctor; it does not diagnose or prescribe.
const ROUTES=[['Cardiology','Cardiologist',/palpitation|heart|blood pressure|\bbp\b|hypertension/],['Neurology','Neurologist',/headache|migraine|seizure|numb|dizz/],['Pulmonology','General physician',/cough|wheez|asthma|breath/],['Orthopaedics','Orthopaedic surgeon',/joint|knee|back pain|bone|fracture/],['Ophthalmology','Ophthalmologist',/\beyes?\b|vision/],['Nephrology','Nephrologist',/kidney|urine/],['Dermatology','Dermatologist',/skin|rash|itch|eczema/],['Diabetes care','General physician',/sugar|diabet|thirst/],['General medicine','General physician',/fever|cold|pain|vomit|stomach|weak|unwell|sick/]];
function suggest(text){
  const hit=ROUTES.find(r=>r[2].test(text.toLowerCase()));if(!hit)return null;
  const docs=db.people.filter(x=>x.group==='Doctors'&&x.detail===hit[1]).slice(0,3).map(x=>x.name).join(', ');
  return`Suggested department: ${hit[0]}\nDoctors (${hit[1]}): ${docs||'none listed, start with a General physician'}\nMedicine: please let the doctor choose it. I can show information with "medicine <name>".\nThis is a keyword match, not a diagnosis. If it is severe or sudden, call 112.`;
}
const older=answer;
answer=function(t){
  const r=older(t);
  if(/^medicine for|suggest.*medicine|which medicine/i.test(t))return suggest(t)||'I can\'t choose a medicine for anyone. Tell me the symptom and I will suggest a department and doctors.';
  return /^(I don't know how|I'm sorry you're unwell)/.test(r)&&suggest(t)||r;
};
