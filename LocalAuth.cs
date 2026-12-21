using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using Map=System.Collections.Generic.Dictionary<string,object>;

internal sealed class LocalAuth
{
    readonly string dir;
    const int Work=600000, SaltSize=32, HashSize=32;
    readonly UTF8Encoding Utf8=new UTF8Encoding(false,true);
    readonly JavaScriptSerializer Json=new JavaScriptSerializer{MaxJsonLength=32768,RecursionLimit=8};
    public bool Unlocked { get; private set; }
    public sealed class Credential {
        public int version=1, work=Work, failures;
        public string user="admin", salt, hash, unlockAfterUtc;
    }
    public LocalAuth(string root){dir=Path.Combine(root,"Oturum");}
    public static bool Allowed(string op){return op=="authStatus"||op=="authSetup"||op=="authLogin";}
    string Result(bool ok,bool setup=false,string error=null,int wait=0,string username=""){return Json.Serialize(new{ok,setup,authenticated=Unlocked,error,wait,username});}
    static string Field(Map r,string name){object v;return r.TryGetValue(name,out v)&&v is string?(string)v:"";}
    static bool ValidUser(string u){return u!=null && u.Length>=3 && u.Length<=32 && u.All(c=>Char.IsLetterOrDigit(c)||c=='.'||c=='_'||c=='-');}
    bool ValidPassword(string p){
        return p.Length>=12&&p.Length<=128&&!p.Any(Char.IsControl)&&Utf8.GetByteCount(p)<=512;
    }
    Credential Load(string path){
        if(new FileInfo(path).Length>8192)throw new InvalidOperationException();
        var c=Json.Deserialize<Credential>(File.ReadAllText(path,Utf8));
        if(c==null||c.version!=1||c.work!=Work||!ValidUser(c.user)||c.failures<0||c.failures>1000||
            Convert.FromBase64String(c.salt).Length!=SaltSize||Convert.FromBase64String(c.hash).Length!=HashSize)throw new InvalidOperationException();
        if(c.unlockAfterUtc!=null)DateTimeOffset.ParseExact(c.unlockAfterUtc,"O",CultureInfo.InvariantCulture,DateTimeStyles.None);
        return c;
    }
    void Commit(string path,Credential c){
        string tmp=Path.Combine(dir,Guid.NewGuid().ToString("N")+".tmp");
        try{
            var data=Utf8.GetBytes(Json.Serialize(c));using(var f=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){f.Write(data,0,data.Length);f.Flush(true);}
            if(File.Exists(path))File.Replace(tmp,path,null);else File.Move(tmp,path);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    byte[] Hash(string password,byte[] salt){
        byte[] pw=Utf8.GetBytes(password);
        try{using(var k=new Rfc2898DeriveBytes(pw,salt,Work,HashAlgorithmName.SHA256))return k.GetBytes(HashSize);}
        finally{Array.Clear(pw,0,pw.Length);}
    }
    static bool Same(byte[] one,byte[] two){
        int diff=one.Length^two.Length;
        for(int i=0;i<HashSize;i++)diff|=one[i]^two[i];
        return diff==0;
    }
    FileStream Lock(){
        var timer=Stopwatch.StartNew();
        while(true)try{return new FileStream(Path.Combine(dir,"auth.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);}
        catch(IOException e){int code=e.HResult&0xffff;if((code!=32&&code!=33)||timer.ElapsedMilliseconds>3000)throw;Thread.Sleep(25);}
    }
    public string Handle(Map request){
        try{
            string op=Field(request,"op");Directory.CreateDirectory(dir);
            using(Lock()){
                string path=Path.Combine(dir,"admin.json");bool exists=File.Exists(path);
                if(op=="authStatus"){var current=exists?Load(path):null;return Result(true,!exists,username:current?.user??"");}
                if(Unlocked)return Result(true);
                string user=Field(request,"username"),p=Field(request,"password");
                if(op=="authSetup"&&!exists){
                    if(!ValidUser(user))return Result(false,true,"Kullanıcı adı 3–32 karakter olmalı; harf, sayı, nokta, tire veya alt çizgi kullanın.");
                    if(!ValidPassword(p))return Result(false,true,"Parola 12–128 karakter olmalı; kontrol karakteri kullanmayın.");
                    if(!String.Equals(p,Field(request,"confirmation"),StringComparison.Ordinal))return Result(false,true,"Parolalar aynı değil.");
                    byte[] salt=new byte[SaltSize];using(var rng=RandomNumberGenerator.Create())rng.GetBytes(salt);
                    byte[] hash=Hash(p,salt);
                    try{Commit(path,new Credential{user=user,salt=Convert.ToBase64String(salt),hash=Convert.ToBase64String(hash)});}
                    finally{Array.Clear(hash,0,hash.Length);}
                    Unlocked=true;return Result(true);
                }
                if(op!="authLogin"||!exists)return Result(false,!exists,"Bu aşamada bu işlem kullanılamıyor.");
                var c=Load(path);var now=DateTimeOffset.UtcNow;
                if(c.unlockAfterUtc!=null){
                    var until=DateTimeOffset.ParseExact(c.unlockAfterUtc,"O",CultureInfo.InvariantCulture,DateTimeStyles.None);
                    if(until>now) return Result(false,false,"Bir süre bekleyip yeniden deneyin.",(int)Math.Ceiling((until-now).TotalSeconds));
                }
                bool match=false;
                if(ValidPassword(p)){
                    byte[] stored=Convert.FromBase64String(c.hash), candidate=Hash(p,Convert.FromBase64String(c.salt));
                    try{match=Same(stored,candidate);}
                    finally{Array.Clear(stored,0,stored.Length);Array.Clear(candidate,0,candidate.Length);}
                }
                if(match&&String.Equals(user,c.user,StringComparison.OrdinalIgnoreCase)){c.failures=0;c.unlockAfterUtc=null;Commit(path,c);Unlocked=true;return Result(true);}
                c.failures=Math.Min(1000,c.failures+1);int wait=c.failures<5?0:Math.Min(300,15*(1<<Math.Min(5,c.failures-5)));
                c.unlockAfterUtc=wait>0?now.AddSeconds(wait).ToString("O",CultureInfo.InvariantCulture):null;
                Commit(path,c);return Result(false,false,"Kullanıcı adı veya parola doğrulanamadı.",wait);
            }
        }catch(Exception){return Result(false,false,"Yerel oturum dosyası doğrulanamadı. Kayıtlar değiştirilmedi.");}
    }
}
