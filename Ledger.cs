using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Text;
using System.Diagnostics;
using System.Globalization;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using Map = System.Collections.Generic.Dictionary<string,object>;

// Single, atomically committed private ledger outside task and note streams.
internal sealed class Ledger
{
    readonly string root;
    static readonly UTF8Encoding Utf8 = new UTF8Encoding(false,true);
    static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
    static readonly TimeZoneInfo Zone = TimeZoneInfo.FindSystemTimeZoneById("Turkey Standard Time");
    static readonly Regex KeyRx = new Regex(@"^[A-Za-z0-9_.:-]{1,100}$");
    const long Limit = 1000000000000L;
    const int FileLimit = 16*1024*1024;
    public sealed class Book {
        public int schema=1, revision;
        public string automaticAt="09:00";
        public Dictionary<string,long> opening=new Dictionary<string,long>();
        public List<Plan> plans=new List<Plan>();
        public List<Entry> entries=new List<Entry>();
        public Dictionary<string,string> requests=new Dictionary<string,string>();
        public List<Budget> budgets=new List<Budget>();
        public string usdTry="", eurTry="";
        public List<string> notified=new List<string>();
    }
    public sealed class Plan {
        public string id, direction, title, currency, date, project, category, detail, series;
        public long amount, effective;
        public bool automatic, booked, overdue;
        public int installment, installments;
        public string settledDate;
    }
    public sealed class Entry {
        public string id, plan, date, created, kind, currency, title, project, category, reference;
        public long delta;
        public bool confirmed;
    }
    public sealed class Budget {
        public string month,currency,project,category;
        public long amount;
    }
    public Ledger(string path) { root=Path.Combine(path,"Muhasebe"); }
    public static JavaScriptSerializer Json() { return new JavaScriptSerializer{MaxJsonLength=FileLimit,RecursionLimit=24}; }
    public static bool Allowed(string op) { return new[]{"ledgerRead","ledgerDeposit","ledgerOpen","ledgerSettings","ledgerPlan","ledgerSettle","ledgerReject","ledgerFx","ledgerCorrection","ledgerBudget","ledgerImport","ledgerBackup","ledgerValidateBackup"}.Contains(op); }
    static InvalidOperationException Error(string msg) { return new InvalidOperationException(msg); }
    static string S(Map o,string k,int limit,bool optional=false) {
        object raw; if(o==null||!o.TryGetValue(k,out raw)||!(raw is string)){if(optional)return "";throw Error("Gerekli alan eksik: "+k);}
        var s=((string)raw).Trim();
        if(s.Length>limit||s.Any(Char.IsControl)||(!optional&&s.Length==0))throw Error("Alan geçersiz: "+k);
        return s;
    }
    static long N(Map o,string k,bool optional=false) {
        object v; if(!o.TryGetValue(k,out v)){if(optional)return 0;throw Error("Tutar eksik.");}
        long n;
        if(!(v is string)&&!(v is int)&&!(v is long))throw Error("Tutar geçersiz.");
        if(!Int64.TryParse(Convert.ToString(v,Inv),NumberStyles.None,Inv,out n)||n<0||n>Limit)throw Error("Tutar kuruş/sent cinsinden tam ve geçerli olmalı.");
        return n;
    }
    static string Currency(string s) { if(!new[]{"TRY","USD","EUR"}.Contains(s))throw Error("Para birimi geçersiz.");return s; }
    static DateTime Date(string s) { DateTime d; if(!DateTime.TryParseExact(s,"yyyy-MM-dd",Inv,DateTimeStyles.None,out d)||d.Year<2000||d.Year>2199)throw Error("Tarih geçersiz.");return d; }
    static string Day(DateTime d) { return d.ToString("yyyy-MM-dd",Inv); }
    static string Id(string s){if(!KeyRx.IsMatch(s))throw Error("Kayıt kimliği geçersiz.");return s;}
    static bool B(Map o,string key) { object v;return o.TryGetValue(key,out v)&&v is bool&&(bool)v; }
    static string Rate(string raw) {
        if(raw=="") return raw;
        decimal n;if(!Decimal.TryParse(raw,NumberStyles.AllowDecimalPoint,Inv,out n)||n<=0||n>1000000m||(Decimal.GetBits(n)[3]>>16)>8)throw Error("Manuel kur geçersiz.");
        return n.ToString(Inv);
    }
    FileStream Lock() {
        var timer=Stopwatch.StartNew();
        while(true) try{return new FileStream(Path.Combine(root,"ledger.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);}
        catch(IOException e){int code=e.HResult&0xffff;if((code!=32&&code!=33)||timer.ElapsedMilliseconds>3000)throw;Thread.Sleep(25);}
    }
    Book Load(string path) {
        if(!File.Exists(path))return new Book();
        if(new FileInfo(path).Length>FileLimit)throw Error("Defter dosyası fazla büyük.");
        Book b=Json().Deserialize<Book>(File.ReadAllText(path,Utf8));
        if(b==null||b.schema!=1||b.revision<0||b.plans==null||b.entries==null||b.opening==null||b.requests==null||b.budgets==null||
           b.plans.Any(p=>p==null||!KeyRx.IsMatch(p.id??"")||p.amount<1||p.effective<0||p.effective>p.amount)||
           b.entries.Any(e=>e==null||e.delta==0||!KeyRx.IsMatch(e.id??""))||
           b.plans.Select(p=>p.id).Distinct().Count()!=b.plans.Count||b.entries.Select(p=>p.id).Distinct().Count()!=b.entries.Count)
            throw Error("Defter doğrulanamadı; kayıtlar değiştirilmedi.");
        return b;
    }
    static void Atomic(string path,string body) {
        byte[] bytes=Utf8.GetBytes(body);if(bytes.Length>FileLimit)throw Error("Defterin kayıt sınırı aşıldı.");
        string tmp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try{
            using(var f=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){f.Write(bytes,0,bytes.Length);f.Flush(true);}
            if(File.Exists(path))File.Replace(tmp,path,null);else File.Move(tmp,path);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    static void Add(Book b,string id,Plan p,string date,DateTimeOffset now,string kind,long delta,bool confirmed,string currency=null,string title=null,string reference=null) {
        if(delta==0)return;
        if(b.entries.Any(e=>e.id==id))throw Error("Hareket zaten kayıtlı.");
        b.entries.Add(new Entry{id=id,plan=p==null?"":p.id,date=date,created=now.ToString("o"),kind=kind,
            currency=p==null?currency:p.currency,title=p==null?title:p.title,project=p==null?"":p.project,category=p==null?"":p.category,delta=delta,confirmed=confirmed,reference=reference??""});
    }
    static bool Tick(Book b,DateTimeOffset now){
        TimeSpan at=TimeSpan.ParseExact(b.automaticAt,@"hh\:mm",Inv);
        bool dirty=false;
        foreach(var p in b.plans.Where(p=>p.direction=="out"&&p.automatic&&!p.booked&&!p.overdue&&p.effective==0).OrderBy(p=>p.date)){
            if(now.DateTime<Date(p.date)+at)continue;
            Add(b,"auto-"+p.id,p,p.date,now,"automatic",-p.amount,false);
            p.booked=true;dirty=true;
        }
        return dirty;
    }
    static Plan Find(Book b,Map request) { var p=b.plans.Find(x=>x.id==S(request,"id",100));if(p==null)throw Error("Plan bulunamadı.");return p; }
    static void Respond(Book b,Map r,string op,string key,DateTimeOffset now){
        var today=Day(now.Date);
        switch(op){
        case "ledgerDeposit":{
            var title=S(r,"title",150);
            var currency=Currency(S(r,"currency",3));
            var amount=N(r,"amount");
            if(amount<1)throw Error("Tutar pozitif olmalı.");
            Add(b,"deposit-"+key,null,today,now,"received",amount,true,currency,title,key);
            return;}
        case "ledgerOpen":{
            if(b.opening.Count>0)throw Error("Açılış bakiyesi artık değiştirilemez. Düzeltme hareketi kullanın.");
            foreach(var c in new[]{"TRY","USD","EUR"})b.opening[c]=N(r,c);
            return;}
        case "ledgerSettings":{
            var s=S(r,"automaticAt",5);
            TimeSpan parsed;if(s.Length!=5||!TimeSpan.TryParseExact(s,@"hh\:mm",Inv,out parsed))throw Error("Saat SS:DD olmalı.");
            b.automaticAt=s;b.usdTry=Rate(S(r,"usdTry",24,true));b.eurTry=Rate(S(r,"eurTry",24,true));return;}
        case "ledgerPlan":{
            string kind=S(r,"direction",4),c=Currency(S(r,"currency",3)),title=S(r,"title",150);
            if(kind!="in"&&kind!="out")throw Error("Yön geçersiz.");
            var date=Date(S(r,"date",10));var amount=N(r,"amount");
            int num=(int)Math.Min(N(r,"count",true),1000);
            if(num==0)num=1;if(num>60||amount<1)throw Error("Tutar veya tekrar sayısı geçersiz.");
            var series=S(r,"series",14,true);if(series!=""&&series!="monthly"&&series!="installments")throw Error("Tekrar türü geçersiz.");
            for(int i=0;i<num;i++){
                var part=series=="installments"?amount/num+(i<amount%num?1:0):amount;
                if(part<1)throw Error("Taksit tutarı sıfır olamaz.");
                b.plans.Add(new Plan{id=Id(key+"-"+(i+1)),direction=kind,currency=c,title=title,date=Day(date.AddMonths(i)),amount=part,
                    automatic=kind=="out"&&B(r,"automatic"),project=S(r,"project",100,true),category=S(r,"category",80,true),detail=S(r,"detail",400,true),
                    series=series,installment=i+1,installments=num});
            }return;}
        case "ledgerSettle":{
            var p=Find(b,r); long value=N(r,"amount");
            if(value<1||value>p.amount-p.effective)throw Error("Kalan tutar aşılıyor veya tutar sıfır.");
            long sign=p.direction=="in"?1:-1;
            if(p.booked) {
                Add(b,"reverse-"+key,p,today,now,"reversal",p.amount,true);
                p.booked=false;
            }
            Add(b,"settle-"+key,p,today,now,p.direction=="in"?"received":"paid",sign*value,true);
            p.effective+=value;p.overdue=p.effective<p.amount;p.settledDate=today; return;}
        case "ledgerReject":{
            var p=Find(b,r);
            if(!p.booked)throw Error("Geri alınacak otomatik düşüm yok.");
            Add(b,"reject-"+key,p,today,now,"reversal",p.amount,true);
            p.booked=false;p.overdue=true;return;}
        case "ledgerFx":{
            var from=Currency(S(r,"from",3)); var to=Currency(S(r,"to",3));var title=S(r,"title",150);
            long outgoing=N(r,"outgoing"),incoming=N(r,"incoming"),fee=N(r,"fee",true);
            if(from==to||outgoing<1||incoming<1)throw Error("Dönüşüm için iki ayrı para ve pozitif tutar gerekli.");
            Add(b,"fx-out-"+key,null,today,now,"fx-out",-outgoing,true,from,title,key);
            Add(b,"fx-in-"+key,null,today,now,"fx-in",incoming,true,to,title,key);
            if(fee>0)Add(b,"fx-fee-"+key,null,today,now,"commission",-fee,true,Currency(S(r,"feeCurrency",3)),title,key);
            return;}
        case "ledgerCorrection":{
            var original=b.entries.Find(e=>e.id==S(r,"id",100));
            if(original==null||!original.confirmed||original.kind=="correction"||original.kind=="reversal")throw Error("Düzeltilebilir kayıt bulunamadı.");
            var title=S(r,"title",150);
            if(b.entries.Any(e=>e.kind=="correction"&&e.reference==original.id))throw Error("Bu hareket zaten düzeltilmiş.");
            var group=new List<Entry>{original};
            if(original.kind=="fx-in"||original.kind=="fx-out"||original.kind=="commission"){
                group=b.entries.Where(e=>e.reference==original.reference&&(e.kind=="fx-in"||e.kind=="fx-out"||e.kind=="commission")).ToList();
                if(group.Count<2||group.Any(g=>b.entries.Any(e=>e.kind=="correction"&&e.reference==g.id)))
                    throw Error("Döviz dönüşümünün karşı kayıtları birlikte düzeltilir; kayıt daha önce düzeltilmiş olabilir.");
            }
            for(int i=0;i<group.Count;i++){
                var entry=group[i];var sourcePlan=entry.plan==""?null:b.plans.Find(x=>x.id==entry.plan);
                Add(b,"cor-"+key+"-"+i,sourcePlan,today,now,"correction",-entry.delta,true,entry.currency,title,entry.id);
                b.entries[b.entries.Count-1].title=title;
            }
            if(original.plan!=""){
                var p=b.plans.Find(x=>x.id==original.plan);
                if(p!=null){p.effective-=Math.Abs(original.delta);p.overdue=true;}
            }
            return;}

        case "ledgerImport":{
            object rows;
            if(!r.TryGetValue("rows",out rows)||!(rows is System.Collections.IEnumerable))throw Error("CSV satırları geçersiz.");
            int count=0;
            foreach(var naked in (System.Collections.IEnumerable)rows){
                if(++count>200)throw Error("Tek aktarım en fazla 200 satır olabilir.");
                var line=naked as Map;
                string ext=Id(S(line,"reference",80));string id="csv-"+ext;
                string title=S(line,"title",150),date=Day(Date(S(line,"date",10))),currency=Currency(S(line,"currency",3));
                long amount=N(line,"amount"); if(amount==0)throw Error("Sıfır tutarlı satır eklenmez.");
                string dir=S(line,"direction",3); if(dir!="in"&&dir!="out")throw Error("Yön geçersiz.");
                long value=dir=="in"?amount:-amount;
                var existing=b.entries.Find(x=>x.id==id);
                if(existing!=null){
                    if(existing.title!=title||existing.currency!=currency||existing.date!=date||existing.delta!=value||existing.reference!=ext)throw Error("Aynı belge referansı farklı bir satırda kullanılmış.");
                    continue;
                }
                Add(b,id,null,date,now,"import",value,true,currency,title,ext);
            }
            if(count==0)throw Error("CSV boş.");
            return;}

        case "ledgerBudget":{
            var m=S(r,"month",7);Date(m+"-01");
            var c=Currency(S(r,"currency",3));var p=S(r,"project",100,true);var cat=S(r,"category",80,true);var a=N(r,"amount");
            b.budgets.RemoveAll(x=>x.month==m&&x.currency==c&&x.project==p&&x.category==cat);
            b.budgets.Add(new Budget{month=m,currency=c,project=p,category=cat,amount=a});return;}
        }
        throw Error("Bu defter işlemi desteklenmiyor.");
    }
    public void CatchUp(DateTimeOffset instant){
        if(!File.Exists(Path.Combine(root,"Defter.json")))return;
        try {
          using(Lock()){
            string path=Path.Combine(root,"Defter.json");var book=Load(path);
            if(Tick(book,TimeZoneInfo.ConvertTime(instant,Zone))){
              book.revision=checked(book.revision+1);Atomic(path,Json().Serialize(book));
            }
          }
        }catch { /* Open ledger after sign-in to retry or surface storage errors. */ }
    }
    public string Handle(Map request,DateTimeOffset instant){
        try{
            string op=S(request,"op",32);
            if(!Allowed(op))throw Error("Defter işlemi desteklenmiyor.");
            var now=TimeZoneInfo.ConvertTime(instant,Zone);
            Directory.CreateDirectory(root);
            using(Lock()){
                string path=Path.Combine(root,"Defter.json");
                var b=Load(path);
                if(op=="ledgerValidateBackup"){
                    string name=Id(S(request,"name",100));string p=Path.Combine(root,"Yedek",name+".json");
                    if(!File.Exists(p))throw Error("Yedek bulunamadı.");
                    var restored=Load(p);
                    return Json().Serialize(new {ok=true,valid=true,restored.revision,records=restored.entries.Count});
                }
                bool dirty=Tick(b,now);
                if(op!="ledgerRead"&&op!="ledgerBackup"){
                    string key=Id(S(request,"key",36));
                    string content=Json().Serialize(request.OrderBy(x=>x.Key).ToDictionary(x=>x.Key,x=>x.Value));
                    string old;
                    if(b.requests.TryGetValue(key,out old)){
                        if(old!=content)throw Error("İşlem kimliği başka içerikle kullanılmış.");
                    }else{
                        Respond(b,request,op,key,now);
                        b.requests.Add(key,content);
                        dirty=true;
                    }
                }
                if(b.notified==null)b.notified=new List<string>();
                var unseen=new List<string>();
                if(op=="ledgerRead"){
                    unseen=b.plans.Where(p=>p.booked&&!b.notified.Contains(p.id)).Select(p=>p.id).ToList();
                    if(unseen.Count>0){b.notified.AddRange(unseen);dirty=true;}
                }
                if(dirty){b.revision=checked(b.revision+1);Atomic(path,Json().Serialize(b));}
                string backup=null;
                if(op=="ledgerBackup"){
                    string dir=Path.Combine(root,"Yedek");Directory.CreateDirectory(dir);
                    backup="defter-"+now.ToString("yyyyMMdd-HHmmss",Inv)+"-"+Guid.NewGuid().ToString("N").Substring(0,8);
                    Atomic(Path.Combine(dir,backup+".json"),Json().Serialize(b));
                }
                var balance=new Dictionary<string,long>();var confirmed=new Dictionary<string,long>();
                var planned=new Dictionary<string,long>();
                foreach(var c in new[]{"TRY","USD","EUR"}){
                    long opening;b.opening.TryGetValue(c,out opening);
                    balance[c]=checked(opening+b.entries.Where(e=>e.currency==c).Sum(e=>e.delta));
                    confirmed[c]=checked(opening+b.entries.Where(e=>e.currency==c&&(e.confirmed||e.kind=="automatic")).Sum(e=>e.delta)
                        +b.plans.Where(p=>p.currency==c&&p.booked).Sum(p=>p.amount));
                    planned[c]=checked(balance[c]+b.plans.Where(p=>p.currency==c&&!p.booked).Sum(p=>(p.direction=="in"?1:-1)*(p.amount-p.effective)));
                }
                return Json().Serialize(new {ok=true,book=b,balance,confirmed,planned,today=Day(now.Date),backup,notifications=unseen.Count});
            }
        }catch(InvalidOperationException e){return Json().Serialize(new{ok=false,error=e.Message});}
        catch(Exception){return Json().Serialize(new{ok=false,error="Defter işlemi tamamlanamadı. Önceki kayıtlar korundu."});}
    }
}
