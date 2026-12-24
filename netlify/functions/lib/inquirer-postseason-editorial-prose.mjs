// Postseason newspaper copy, not an editorial assignment. Only sentence-level
// prose substitutions; no scores, schedule, identities or evidence are changed.
const verbs={
 Ask:'The question is',Review:'The front office has reason to review',Check:'The front office needs to check',
 Compare:'The useful comparison is between',Consider:'The offseason case includes',Examine:'The offseason review includes',
 Inspect:'The club has reason to inspect',Put:'The club can put',Give:'The roster has reason to give',
 Use:'Management can use',Set:'The manager has room to set',Identify:'The club needs to identify',
 Determine:'The club needs to determine',Decide:'The front office must decide',Look:'The front office can look',
 Start:'The offseason can start',Take:'The front office can take',Assess:'The next evaluation can assess',
 Avoid:'The club has good reason to avoid',Establish:'The offseason offers a chance to establish',
 Separate:'The club has to separate',Bring:'The front office can bring',Spend:'The budget is better spent',
 Verify:'The club has reason to verify',Make:'The offseason offers room to make',Keep:'The club can keep',
 Find:'The front office has time to find',Distinguish:'The club needs to distinguish',
 Strip:'The offseason offers a chance to strip',Protect:'The club has reason to protect',
 Listen:'The club can listen',Walk:'The club can walk',Decline:'The manager can decline',
 Investigate:'The offseason gives the club time to investigate',Note:'The club also has',
 Treat:'The club can treat',Pay:'The market warrants paying',Build:'The club can build',
 Study:'The roster has reason to study',Resist:'The club has reason to resist',
 Demand:'The supporters can demand',Choose:'The club has room to choose',Judge:'The club can judge',
 Weigh:'The front office can weigh',Measure:'The budget needs to measure',Test:'The club can test',
 Match:'The front office can match',Focus:'The offseason focus belongs',Question:'The club can question',
 Count:'The club can count',Remember:'The club still has',Begin:'The offseason can begin',
 Prepare:'The front office has time to prepare',Reconsider:'The club has reason to reconsider',
 Enter:'The club can enter',Save:'The club can save',Reopen:'The front office can reopen',
 Resolve:'The club has time to resolve',Evaluate:'The front office can evaluate',
 Finish:'The club has time to finish',Go:'The club can go',Write:'The front office can write',
 Require:'The club can require',Direct:'The club can direct',Prioritize:'The club can prioritize',
 Define:'The club needs to define',Plan:'The club can plan'
};
export function editorializePostseasonParagraph(p,name){
 if(typeof p!=='string')return p;
 return p
 .replace(/(^|[.!?]\s+)(Do not)\s+/g, '$1There is no reason to ')
 .replace(/(^|[.!?]\s+)([A-Z][a-z]+) (?=[^.!?])/g,(m,b,v)=>{
   if(!Object.hasOwn(verbs,v))return m;
   // Verbs whose objects are not noun phrases retain natural verb syntax.
   if(v==='Ask')return b+'The club has to ask ';
   if(v==='Compare')return b+'The front office can compare ';
   if(v==='Consider')return b+'The club has reason to consider ';
   if(v==='Examine')return b+'The front office can examine ';
   if(v==='Spend')return b+'The club can spend ';
   if(v==='Pay')return b+'The club has reason to pay ';
   if(v==='Focus')return b+'The club can focus ';
   if(v==='Note')return b+'The club can note ';
   if(v==='Remember')return b+'The club should remember ';
   return b+verbs[v]+' ';
 })
 .replace(/The (?:latest )?(?:observed|recorded) contribution (?:for|on) /g,'The latest production for ')
 .replace(/The NFL sample for /g,'The NFL production for ')
 .replace(/the next observable development milestone/g,'the next opportunity for more NFL work')
 .replace(/the named player performance to compare against that earlier team result/g,'one of the reasons for the latest win')
 .replace(/the completed (\d+-\d+(?:-\d+)?) belongs to /gi,'the regular-season record of $1 belongs to ')
 .replace(/(The|the) (\d+-\d+(?:-\d+)?) finish of ([^.]+) are on the books/g,'$1 $2 finish of $3 is on the books')
 .replace(/verified individual fantasy points/g,'available individual fantasy points')
 .replace(/recorded production/g,'actual production')
 .replace(/observed work/g,'NFL work')
 .replace(/measured scoring/g,'individual scoring')
 .replace(/ supplies the context; /g,'; ')
 .replace(/latest (?:NFL )?observation/g,'latest NFL performance')
 .replace(/current production observation/g,'latest production')
 .replace(/lower production observation/g,'lower score')
 .replace(/a poor observation/gi,'a poor performance')
 .replace(/one weak observation/g,'one quiet outing')
 .replace(/single observation/g,'single game')
 .replace(/the season reference is/gi,'the longer-term production comes from')
 .replace(/season reference:/gi,'season average:')
 .replace(/the broader reference is/gi,'the season average belongs to')
 .replace(/the longer evidence is/gi,'over the season:')
 .replace(/the leading weekly evidence for (.*?) are /gi,'The leading Week 15 performance for $1 came from ')
 .replace(/available observations/g,'individual scores')
 .replace(/scoring observations/g,'individual scores')
 .replace(/these observations/g,'these performances')
 .replace(/the observations/g,'the performances')
 .replace(/underlying role evidence/g,'NFL workload')
 .replace(/available role evidence/g,'actual NFL workload')
 .replace(/highest verified starter production/gi,'Leading starter')
 .replace(/The verified price of/g,'The dynasty appraisal for')
 .replace(/the evidence has escaped into the open/g,'the numbers are not going away')
 .replace(/(^|[.!?]\s+)(The club|The front office|Management) (can|has reason to|has to|needs to|must|has time to) /g,(m,b,subject,verb)=>name?b+name+(name.endsWith('s')?'’':'’s')+' front office '+verb+' ':m);
}
