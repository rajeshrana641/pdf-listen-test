/* A made-up newsletter, zipped in the same layout Substack uses, so people can try the tool without their own export. */
(function(){
const H='https://slowkitchen.substack.com';
const fa=n=>`<a class="footnote-anchor" data-component-name="FootnoteAnchorToDOM" id="footnote-anchor-${n}" href="#footnote-${n}" target="_self">${n}</a>`;
const fn=(n,t)=>`<div class="footnote" data-component-name="FootnoteToDOM"><a id="footnote-${n}" href="#footnote-anchor-${n}" class="footnote-number" contenteditable="false" target="_self">${n}</a><div class="footnote-content"><p>${t}</p></div></div>`;
const sub='<div class="subscription-widget-wrap-editor" data-attrs="{}"><div class="subscription-widget show-subscribe"><div class="preamble"><p class="cta-caption">The Slow Kitchen is a reader-supported publication. Subscribe to receive new posts.</p></div><form class="subscription-widget-subscribe"><input type="email"><input type="submit" value="Subscribe"></form></div></div>';
const share='<p class="button-wrapper" data-attrs="{&quot;url&quot;:&quot;https://slowkitchen.substack.com/p/x?action=share&quot;,&quot;text&quot;:&quot;Share&quot;}"><a class="button primary" href="https://slowkitchen.substack.com/p/x?action=share"><span>Share</span></a></p>';
const pic=(()=>{try{const c=document.createElement('canvas');c.width=1400;c.height=860;const x=c.getContext('2d');x.fillStyle='#e9e4da';x.fillRect(0,0,1400,860);x.fillStyle='#b9b0a0';x.fillRect(0,600,1400,260);x.fillStyle='#4a4640';x.beginPath();x.moveTo(420,380);x.lineTo(980,380);x.lineTo(930,680);x.quadraticCurveTo(700,730,470,680);x.fill();x.fillStyle='#6a645b';x.beginPath();x.ellipse(700,380,280,46,0,0,7);x.fill();x.fillStyle='#d8cdb8';x.beginPath();x.ellipse(700,384,250,34,0,0,7);x.fill();x.strokeStyle='#4a4640';x.lineWidth=26;x.beginPath();x.moveTo(980,440);x.lineTo(1230,400);x.stroke();x.lineWidth=7;x.strokeStyle='#a79f91';for(const k of [590,700,810]){x.beginPath();x.moveTo(k,310);x.bezierCurveTo(k-50,240,k+50,190,k,110);x.stroke()}return c.toDataURL('image/jpeg',.9)}catch(e){return ''}})();
const P=[
['101.why-i-stopped-timing-my-onions','2024-01-14','Why I stopped timing my onions','Recipes say ten minutes. Recipes are being polite.',
`<p>Every recipe I grew up with told me to soften an onion for ten minutes. I believed them for about twenty years. Then one evening the kitchen clock stopped, and I cooked by looking instead, and supper was better than it had any right to be.${fa(1)}</p>
<p>What happens in the pan is not really about minutes. The onion gives up its water first, and until that water has gone nothing else can begin. You can hear it. A wet pan hisses; a pan that is ready to brown goes quiet, and the smell changes from sharp to sweet at almost the same moment.</p>
${sub}
<h2>Listen before you look</h2>
<p>So here is the only rule I have kept. Put the lid on for the first stretch, take it off when the hiss drops, and do not touch the heat until the edges turn the colour of weak tea. In my kitchen, on my stove, with my heavy pan, that takes something closer to forty minutes. In yours it may not.</p>
<p>The science is well explained in <a href="https://www.example.com/kitchen-science/browning?utm_source=substack&amp;utm_medium=email">this long piece on browning</a>, which I recommend reading with something slow on the back burner. The short version is that sugar and time do most of the work, and that hurrying swaps one for the other.</p>
<blockquote><p>A cook who watches the clock is watching the wrong thing.</p></blockquote>
<p>I will come back to the question of the pan itself, because I have opinions, and because three of you have already written to ask.</p>${share}
${fn(1,'It was lentils. I had planned them for seven and we ate at a quarter to nine, which nobody has let me forget.')}`],
['102.the-only-pan-you-need','2024-02-11','The only pan you need','A love letter to eleven pounds of iron',
`<p>As I admitted when I wrote about <a href="${H}/p/why-i-stopped-timing-my-onions">giving up on kitchen timers</a>, I have opinions about pans. Mostly I have one opinion, which is that you need fewer of them.</p>
<div class="captioned-image-container"><figure><a class="image-link image2" href="${pic}"><div class="image2-inset"><picture><img src="${pic}" width="1400" height="860" alt="A heavy pot, steaming"></picture></div></a><figcaption class="image-caption">The pot in question, on an ordinary Tuesday.</figcaption></figure></div>
<p>Mine was my grandmother’s. It is a cast-iron casserole with a chipped lid, and it has been dropped at least twice, once onto a foot. It holds heat the way a stone wall does: slowly taken in, slowly given back. That is the whole secret of it. A thin pan reports every change in the flame. A heavy one forgives you.</p>
<h3>What it is good for</h3>
<ul><li><p>Beans, which want to be left alone</p></li><li><p>Bread, because the lid keeps the steam in${fa(1)}</p></li><li><p>Anything that begins with an onion</p></li></ul>
<h3>What it is bad for</h3>
<p>Fish. Eggs. Being washed by guests. If you buy one second-hand, look at the base before the enamel; a chip on the rim is a story, but a crack in the base is an ending. There is a good guide to <a href="https://www.example.org/repair/cast-iron">checking old cast iron</a> if you want photographs of both.</p>
<p>People ask what I would buy if I had to start again. The honest answer is that I would go round to the houses of older relatives and be very helpful with the washing-up.</p>
${fn(1,'Preheat the pot empty for half an hour. Then use proper gloves. I say this as someone with a small, straight scar.')}`],
['103.a-video-lesson','2024-03-10','What the first video taught me about recipes','Nineteen seconds, no ingredients list',
`<p>The first clip ever put on YouTube lasts nineteen seconds. A man stands in front of some elephants, says that they have really long trunks, and stops. I think about it whenever I write a recipe.</p>
<div id="youtube2-jNQXAC9IVRw" class="youtube-wrap" data-attrs="{&quot;videoId&quot;:&quot;jNQXAC9IVRw&quot;,&quot;startTime&quot;:null,&quot;endTime&quot;:null}"><div class="youtube-inner"><iframe src="https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?rel=0" title="Me at the zoo"></iframe></div></div>
<p>He says what is in front of him. He does not explain where elephants come from or how his grandmother felt about them. Then he gets out of the way. Most recipes could learn from this, including nearly all of mine.</p>
<p>So this month’s lesson is short. Warm some oil. Add garlic, sliced, not crushed. When it smells like the reason you came into the kitchen, add a tin of white beans and half a glass of water. Cook until it looks like supper. Salt. Bread. Done.</p>
<p>If you make it in <a href="${H}/p/the-only-pan-you-need">the heavy pan</a>, turn off the heat two minutes early. The pan will not notice for a while.</p>`],
['104.letters-about-bread','2024-04-14','Letters about bread','You wrote. I have answered some of you.',
`<p>The bread post I have not written yet has already produced more letters than anything I have. A few of them, with answers.</p>
<p><strong>From Tomasz, who bakes at altitude:</strong> <em>My loaves rise like balloons and then collapse. What am I doing wrong?</em></p>
<p>Nothing, except living on a mountain. Air pressure is lower, so the dough rises faster than its structure can keep up. Use a little less yeast, give it a shorter rise, and bake it slightly hotter. The <a href="https://www.example.edu/extension/high-altitude-baking">high-altitude baking notes</a> from a university extension office are plain and useful.${fa(1)}</p>
<p><strong>From Ines, who is nine:</strong> <em>Why does bread have holes?</em></p>
<p>Because it is full of tiny creatures breathing out. This is true, and you should tell everyone at school.</p>
<p><strong>From someone who signed only “Hungry”:</strong> <em>Is it all right to eat it hot?</em></p>
<p>Every baker will tell you to wait an hour, because the crumb is still setting. Every baker, alone in the kitchen, eats the heel standing up, with butter. Do as we do.</p>
<hr>
<ol><li><p>Weigh the flour. Cups lie.</p></li><li><p>Write down what you did, even when it works. Especially when it works.</p></li><li><p>Let it cool, or do not, but own the decision.</p></li></ol>
${fn(1,'Extension offices are among the great unglamorous achievements of public life. Mine once identified a mould for me by telephone.')}`],
['105.the-case-for-leftovers','2024-05-12','The case for leftovers','Monday is a meal that Sunday has already cooked',
`<p>I used to think of leftovers as a failure of planning. I now think of them as the plan. A pot of beans on Sunday is soup on Monday, and on Tuesday, mashed on toast with lemon, it is something people compliment you on.</p>
<p>The trick is to season for today and keep back something sharp for tomorrow. Food goes flat overnight. Vinegar, pickles, chopped herbs, a spoonful of yoghurt: any of these will wake it up. Salt alone will not.${fa(1)}</p>
<h2>Three that improve</h2>
<p>Stews, because the sauce thickens and the flavours stop arguing. Curries, for the same reason. And almost anything built on slowly cooked onions, for reasons I went on about <a href="${H}/p/why-i-stopped-timing-my-onions">at the beginning of the year</a>.</p>
<h2>Two that do not</h2>
<p>Salads that have already been dressed, and conversations about whose turn it was to do the shopping.</p>
<p>Cool things quickly, keep them cold, and be brave about throwing away what you are unsure of. The food safety people have <a href="https://www.example.gov/food-safety/leftovers">a clear page on how long is too long</a>, and they are less romantic about it than I am, which is as it should be.</p>${sub}
${fn(1,'I have tested this more than I would like to admit. The control group was my brother.')}`],
['106.what-the-year-taught-me','2024-12-15','What the year taught me','Twelve months, one pot, some conclusions',
`<p>I began the year <a href="${H}/p/why-i-stopped-timing-my-onions">by ignoring the clock</a> and I am ending it by ignoring most of my own advice. That seems about right. Advice is a handrail, and sooner or later you know the stairs.</p>
<p>Here is what is left when I tip out the rest. Cook the onion properly. Own <a href="${H}/p/the-only-pan-you-need">one good pan</a>. Say less. <a href="${H}/p/letters-about-bread">Write back to children</a> first, because their questions are better. Make <a href="${H}/p/the-case-for-leftovers">too much on Sundays</a>.</p>
<div class="pullquote"><p>Nobody has ever remembered a supper for being on time.</p></div>
<p>To those of you who read every month: thank you. To those who cooked something, and then wrote to tell me that it went wrong: thank you even more. The failures were by far the best letters, and I have kept them all in a drawer with the corkscrews.</p>
<p>Next year there will be soup. There will be, at last, the bread post. And there will be a new clock for the kitchen, a present from my brother, who says he would like to eat before nine.</p>${share}`],
['107.unfinished-soup-draft','','Unfinished soup draft','','<p>Notes to self. Barley?</p>']
];
window.sampleZip=async function(){const z=new JSZip(),q=s=>'"'+String(s).replace(/"/g,'""')+'"';
z.file('posts.csv','post_id,post_date,is_published,email_sent_at,inbox_sent_at,type,audience,title,subtitle,podcast_url\n'+P.map(p=>[p[0],p[1]?p[1]+'T09:00:00.000Z':'',p[1]?'true':'false','','','newsletter','everyone',q(p[2]),q(p[3]),''].join(',')).join('\n'));
P.forEach(p=>z.file('posts/'+p[0]+'.html',p[4]));return z.generateAsync({type:'arraybuffer'})};
})();
