// Entre nous — données d'exemple (fictives), pour essayer l'appli
export function demoData(now) {
  const m = 60000;
  const louDrawing = 'M40 45 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0 M60 13 L60 5 M60 77 L60 85 M28 45 L20 45 M92 45 L100 45 M38 23 L32 17 M82 23 L88 17 M170 122 L170 80 L205 54 L240 80 L240 122 Z M198 122 L198 100 L212 100 L212 122 M178 88 L192 88 L192 100 L178 100 Z M120 124 L300 124';
  const created = now - 30 * 24 * 60 * m;
  return {
    v: 1,
    settings: {},
    alters: [
      { id: 'demo-alex', name: 'Alex', color: '#3F5BD8', lang: 'fr', simple: false, types: [], roles: ['host'], age: '', symbol: '', photo: '', helps: 'Savoir ce qui s’est passé pendant que je n’étais pas là.', bothers: 'Les trous de mémoire sans explication.', welcome: '', created },
      { id: 'demo-sam', name: 'Sam', color: '#C4502A', lang: 'en', simple: false, types: ['introject'], roles: ['protector'], age: '', symbol: 'shield', photo: '', helps: 'Being told the plan ahead of time.', bothers: 'People talking over me.', welcome: 'Merci de veiller sur nous, Sam. Tu as ta place ici.', created },
      { id: 'demo-lou', name: 'Lou', color: '#1F7F73', lang: 'fr', simple: true, types: ['little'], roles: [], age: '7', symbol: 'star', photo: '', helps: 'Les dessins et mon toutou.', bothers: 'Quand ça crie.', welcome: 'Bienvenue Lou. Ici, c’est ton coin à toi.', created },
      { id: 'demo-nora', name: 'Nora', color: '#7B45C9', lang: 'fr', simple: false, types: [], roles: ['caretaker'], age: '', symbol: 'music', photo: '', helps: 'La musique douce, marcher dehors.', bothers: 'Être pressée.', welcome: 'Contente de te connaître, Nora.', created }
    ],
    feed: [
      { id: 'demo-f1', type: 'friend', ts: now - 25 * m, friendName: 'Marie', text: 'Merci pour le beau souper d’hier. Je pense à toi, on se reprend ça quand tu veux.', claimedBy: null },
      { id: 'demo-f2', type: 'trace', ts: now - 40 * m, authors: ['demo-alex'], mood: 'tired', text: 'Épicerie faite, mais j’ai oublié le lait. Rendez-vous chez la dentiste confirmé jeudi.', unsure: false, difficult: false, paths: [], claimedBy: null },
      { id: 'demo-f3', type: 'arrival', ts: now - 45 * m, authors: ['demo-alex'] },
      { id: 'demo-f4', type: 'trace', ts: now - 125 * m, authors: ['demo-lou'], mood: 'joy', text: 'j’ai joué avec le chat', unsure: false, difficult: false, paths: [louDrawing], claimedBy: null },
      { id: 'demo-f5', type: 'arrival', ts: now - 130 * m, authors: ['demo-lou'] },
      { id: 'demo-f6', type: 'trace', ts: now - 300 * m, authors: ['demo-nora'], mood: 'scared', text: 'J’ai fait un cauchemar sur l’ancienne maison. Je voulais juste que ce soit écrit quelque part.', unsure: false, difficult: true, paths: [], claimedBy: null },
      { id: 'demo-f7', type: 'arrival', ts: now - 305 * m, authors: ['demo-nora'] },
      { id: 'demo-f8', type: 'trace', ts: now - 360 * m, authors: ['demo-alex', 'demo-sam'], mood: 'angry', text: 'Le bruit du voisin a fait monter la colère. Pas certain·e qu’elle venait de moi.', unsure: true, difficult: false, paths: [], claimedBy: null },
      { id: 'demo-f9', type: 'arrival', ts: now - 365 * m, authors: ['demo-alex', 'demo-sam'] },
      { id: 'demo-f10', type: 'thanks', ts: now - 26 * 60 * m, authors: ['demo-alex'], to: 'demo-sam', text: 'Merci d’avoir géré l’appel avec le propriétaire.' }
    ],
    messages: [
      { id: 'demo-m1', ts: now - 30 * m, from: ['demo-alex'], to: 'all', text: 'Rendez-vous chez la dentiste jeudi à 14 h. La carte d’assurance est dans le portefeuille.', seenBy: ['demo-alex'], difficult: false },
      { id: 'demo-m2', ts: now - 180 * m, from: ['demo-sam'], to: 'demo-alex', text: 'I called the landlord. He’s fixing the heater on Monday.', seenBy: ['demo-sam'], difficult: false },
      { id: 'demo-m3', ts: now - 27 * 60 * m, from: ['demo-nora'], to: 'demo-lou', text: 'Lou, j’ai mis ton toutou sur le lit.', seenBy: ['demo-nora'], difficult: false }
    ]
  };
}
