// Fixed illustrative hands, strongest first. Never sourced from the active deck.
const card=(rank:number,suit:number)=>13*suit+rank-2;
export const pokerHandGuide=[
 {name:'Royal flush',description:'Ace-high straight flush',cards:[card(10,3),card(11,3),card(12,3),card(13,3),card(14,3)]},
 {name:'Straight flush',description:'Five consecutive cards of one suit',cards:[card(5,2),card(6,2),card(7,2),card(8,2),card(9,2)]},
 {name:'Four of a kind',description:'Four cards of the same rank',cards:[card(11,0),card(11,1),card(11,2),card(11,3),card(3,0)]},
 {name:'Full house',description:'Three of a kind and a pair',cards:[card(12,0),card(12,1),card(12,3),card(7,2),card(7,0)]},
 {name:'Flush',description:'Five cards of one suit',cards:[card(14,1),card(11,1),card(8,1),card(5,1),card(2,1)]},
 {name:'Straight',description:'Five consecutive ranks',cards:[card(4,0),card(5,1),card(6,2),card(7,3),card(8,0)]},
 {name:'Three of a kind',description:'Three cards of the same rank',cards:[card(9,0),card(9,1),card(9,3),card(13,2),card(3,0)]},
 {name:'Two pair',description:'Two different pairs',cards:[card(14,0),card(14,1),card(6,2),card(6,3),card(10,0)]},
 {name:'One pair',description:'Two cards of the same rank',cards:[card(13,0),card(13,2),card(11,1),card(8,3),card(4,0)]},
 {name:'High card',description:'None of the combinations above',cards:[card(14,0),card(12,2),card(9,3),card(6,1),card(3,0)]}
] as const;
