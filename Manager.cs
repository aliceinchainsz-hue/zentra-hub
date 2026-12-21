using System;
using System.IO;
using System.Linq;
using System.Globalization;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using Map = System.Collections.Generic.Dictionary<string,object>;
internal sealed class Manager
{
    readonly string root;
    public Manager(string path){root=Path.Combine(path,"Yoneticim");}
    public sealed class Meta {public string taskId,review,verified,decision,focus,noteId,files;public string[] depends;public int version;}
    public sealed class Data {public int version; public List<Meta> items=new List<Meta>();}
    static readonly JavaScriptSerializer Json=new JavaScriptSerializer{MaxJsonLength=4*1024*1024,RecursionLimit=20};
    static string Get(Map map,string key,int max=1600){object v;if(!map.TryGetValue(key,out v)||!(v is string))return "";string s=((string)v).Trim();if(s.Length>max)throw new InvalidOperationException("Alan sınırı aşıldı.");return s;}
    static bool Iso(string date){DateTime parsed;return date==""||DateTime.TryParseExact(date,"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out parsed);}
    static bool Cycle(Data d,string id,HashSet<string> active,HashSet<string> complete){
        if(complete.Contains(id))return false;
        if(!active.Add(id))return true;
        var x=d.items.Find(m=>m.taskId==id);
        if(x!=null&&(x.depends??new string[0]).Any(other=>Cycle(d,other,active,complete)))return true;
        active.Remove(id);complete.Add(id);return false;
    }
    public static bool Allowed(string op){return op=="managerRead"||op=="managerSave"||op=="managerBackup";}
    public string Handle(Map request,Func<string,bool> validTask,Func<string,bool> validNote){
        try{
            if(request==null)throw new InvalidOperationException("İstek eksik.");
            var op=Get(request,"op");Directory.CreateDirectory(root);
            using(var gate=new FileStream(Path.Combine(root,"manager.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None)){
              string path=Path.Combine(root,"Yoneticim.json");
              var d=File.Exists(path)?Load(path):new Data();
              string backup=null;
              if(op=="managerSave"){
                string id=Get(request,"taskId",128);
                if(id==""||!validTask(id))throw new InvalidOperationException("Görev bulunamadı.");
                var old=d.items.Find(m=>m.taskId==id);
                int version; if(!Int32.TryParse(Get(request,"version",12),out version)||version!=(old==null?0:old.version))throw new InvalidOperationException("Görev yöneticisi kaydı değişti; yeniden açın.");
                var m=new Meta{taskId=id,review=Get(request,"review",10),verified=Get(request,"verified",10),
                    decision=Get(request,"decision",1000),focus=Get(request,"focus",10),noteId=Get(request,"noteId",128),files=Get(request,"files",1400),
                    depends=Get(request,"depends",6000).Split(new[]{'\n'},StringSplitOptions.RemoveEmptyEntries).Select(x=>x.Trim()).Distinct().ToArray(),
                    version=checked(version+1)};
                if(m.files.Any(c=>Char.IsControl(c)&&c!='\n'&&c!='\r'&&c!='\t')||m.depends.Any(x=>!validTask(x))||
                   !Iso(m.review)||!Iso(m.verified)||!Iso(m.focus)||(m.noteId!=""&&!validNote(m.noteId)))
                    throw new InvalidOperationException("Tarih, dosya işaretçisi, not veya bağımlılık geçersiz.");
                if(old!=null)d.items.Remove(old);
                d.items.Add(m);
                if(Cycle(d,id,new HashSet<string>(),new HashSet<string>()))throw new InvalidOperationException("Görev bağımlılıkları döngü oluşturamaz.");
                d.version=checked(d.version+1);
                Commit(path,d);
              }else if(op=="managerBackup"){
                string dir=Path.Combine(root,"Yedek");Directory.CreateDirectory(dir);
                backup=Path.Combine(dir,DateTime.UtcNow.ToString("yyyyMMdd-HHmmss",CultureInfo.InvariantCulture)+"-"+Guid.NewGuid().ToString("N")+".json");
                Commit(backup,d);
                if(Load(backup).version!=d.version)throw new InvalidOperationException("Yedek doğrulanamadı.");
              }
              return Json.Serialize(new{ok=true,data=d,backupPath=backup});
            }
        }catch(InvalidOperationException e){return Json.Serialize(new{ok=false,error=e.Message});}
        catch(Exception){return Json.Serialize(new{ok=false,error="Yönetici kaydı tamamlanamadı. Önceki kayıtlar korundu."});}
    }
    Data Load(string path){
        var d=Json.Deserialize<Data>(File.ReadAllText(path,new System.Text.UTF8Encoding(false,true)));
        if(d==null||d.version<0||d.items==null||d.items.Any(x=>x==null||x.version<1||String.IsNullOrEmpty(x.taskId))||d.items.Select(x=>x.taskId).Distinct().Count()!=d.items.Count)throw new InvalidOperationException("Yönetici dosyası doğrulanamadı.");
        return d;
    }
    void Commit(string path,Data d){
        var tmp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try{
          var bytes=new System.Text.UTF8Encoding(false,true).GetBytes(Json.Serialize(d));
          using(var file=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){file.Write(bytes,0,bytes.Length);file.Flush(true);}
          if(File.Exists(path))File.Replace(tmp,path,null);else File.Move(tmp,path);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
}
