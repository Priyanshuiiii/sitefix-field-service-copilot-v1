// A small, inspectable local TF-IDF embedding model. Lexical vectors do not claim
// neural semantic understanding. Hard model/language/symptom constraints remain
// authoritative; vector similarity only ranks evidence within those constraints.
export class LocalVectorIndex {
  private idf=new Map<string,number>();
  private vectors=new Map<string,Map<string,number>>();
  constructor(documents:{id:string;text:string}[]){
    const counts=new Map<string,number>();
    for(const d of documents)for(const term of new Set(this.tokens(d.text)))counts.set(term,(counts.get(term)??0)+1);
    for(const [term,n] of counts)this.idf.set(term,Math.log((documents.length+1)/(n+1))+1);
    for(const d of documents)this.vectors.set(d.id,this.embed(d.text));
  }
  private tokens(text:string){return text.toLowerCase().normalize('NFKC').match(/[\p{L}\p{M}\p{N}-]+/gu)??[];}
  embed(text:string){
    const counts=new Map<string,number>();
    for(const token of this.tokens(text))counts.set(token,(counts.get(token)??0)+1);
    const vector=new Map<string,number>();let norm=0;
    for(const [token,n] of counts){const v=(1+Math.log(n))*(this.idf.get(token)??0);if(v){vector.set(token,v);norm+=v*v;}}
    if(norm)for(const [token,v] of vector)vector.set(token,v/Math.sqrt(norm));return vector;
  }
  rank(query:string,ids:string[]){
    const q=this.embed(query);
    return ids.map(id=>({id,score:[...q].reduce((sum,[term,v])=>sum+v*(this.vectors.get(id)?.get(term)??0),0)})).sort((a,b)=>b.score-a.score);
  }
}
