using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using Map = System.Collections.Generic.Dictionary<string,object>;

// The UI reads all three streams. Every mutation commits exactly one stream.
// The command-line milestone path never reads the private note stream.
public sealed class Store
{
    private const int Limit = 64 * 1024 * 1024;
    private const string WorkFile = "projects.json", FactsFile = "milestones.json", NotesFile = "notes.json";
    private static readonly string[] Files = { WorkFile, FactsFile, NotesFile };
    private static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);
    private static readonly CultureInfo Tr = CultureInfo.GetCultureInfo("tr-TR");
    private static readonly Regex IdPattern = new Regex(@"\A[A-Za-z0-9][A-Za-z0-9._:-]{0,127}\z");
    private const string Conflict = "Bu kayıt başka bir yerde değişti. Yazdıklarınızı koruyup güncel kaydı açın.";
    private readonly string directory, live;

    public Store(string directory)
    {
        this.directory = Path.GetFullPath(directory);
        live = Path.Combine(this.directory, "Veri");
    }

    private sealed class Problem : Exception { public Problem(string message) : base(message) {} }
    private sealed class Project { public string id, name, icon; }
    private sealed class TaskItem
    {
        public string id, projectId, title, status, priority, next, blocker;
        public int version;
    }
    private sealed class History { public string taskId, date, title; }
    private sealed class Milestone { public string id, projectId, taskId, title, evidence, date; }
    private sealed class Note
    {
        public string id, projectId, title, body, updated;
        public int version;
    }
    private sealed class Work
    {
        public int schema, revision;
        public List<Project> projects;
        public List<TaskItem> tasks;
        public List<History> history;
    }
    private sealed class Facts
    {
        public int schema, revision;
        public List<Milestone> milestones;
    }
    private sealed class PrivateNotes
    {
        public int schema, revision;
        public List<Note> notes;
    }

    private static JavaScriptSerializer Json()
    {
        return new JavaScriptSerializer { MaxJsonLength = Limit, RecursionLimit = 16 };
    }
    private static string Now() { return DateTimeOffset.Now.ToString("o", CultureInfo.InvariantCulture); }
    private static string Key() { return Guid.NewGuid().ToString("N"); }
    private static string Error(string message) { return Json().Serialize(new { ok = false, error = message }); }

    public string Handle(string json)
    {
        try
        {
            if (String.IsNullOrWhiteSpace(json) || json.Length > 1024 * 1024)
                throw new Problem("İstek boş veya çok büyük.");
            var request = Json().DeserializeObject(json) as Map;
            string op = Field(request, "op", 32);
            if (!new[] { "read", "saveTask", "saveNote", "deleteNote", "addProject", "editProject", "backup", "milestone" }.Contains(op))
                throw new Problem("Bu işlem desteklenmiyor.");
            Directory.CreateDirectory(directory);
            using (var gate = Lock())
            {
                Initialize(gate);
                return Execute(request, op);
            }
        }
        catch (Problem e) { return Error(e.Message); }
        catch (UnauthorizedAccessException) { return Error("Veri klasörüne erişilemiyor. Klasör izinlerini kontrol edin."); }
        catch (IOException) { return Error("Dosyaya erişilemiyor. Kullanılabilir alanı ve dosya izinlerini kontrol edin."); }
        catch (Exception) { return Error("İşlem tamamlanamadı. Gönderilen alanları kontrol edin."); }
    }

    public string HandleManager(Map request)
    {
        try
        {
            Directory.CreateDirectory(directory);
            using(var gate = Lock())
            {
                Initialize(gate);
                var work=Load<Work>(WorkFile, ValidWork);
                // Look up a note ID only when linking; its contents stay in its own stream.
                return new Manager(directory).Handle(request,
                    id=>work.tasks.Any(x=>x.id==id),
                    id=>Load<PrivateNotes>(NotesFile,n=>ValidNotes(n,work)).notes.Any(x=>x.id==id));
            }
        }
        catch { return Error("Yönetici kaydı açılamadı; önceki dosyalar korundu."); }
    }
    private FileStream Lock()
    {
        string path = Path.Combine(directory, "pano.lock");
        var timer = System.Diagnostics.Stopwatch.StartNew();
        while (true)
        {
            try { return new FileStream(path, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None); }
            catch (IOException ex)
            {
                int code = ex.HResult & 0xffff;
                if (code != 32 && code != 33) throw;
                if (timer.ElapsedMilliseconds > 8000)
                    throw new Problem("Başka bir işlem kayıtları kullanıyor. Biraz sonra tekrar deneyin.");
                Thread.Sleep(25);
            }
        }
    }

    private string Execute(Map request, string op)
    {
        var work = Load<Work>(WorkFile, ValidWork);
        var facts = Load<Facts>(FactsFile, f => ValidFacts(f, work));
        if (op == "milestone") return AddMilestone(Child(request, "milestone"), work, facts);
        var notes = Load<PrivateNotes>(NotesFile, n => ValidNotes(n, work));
        string taskId = null, noteId = null, projectId = null, backupPath = null;
        string target = null;
        object stream = null;
        switch (op)
        {
            case "addProject":
                string name = Field(request, "name", 80);
                if (work.projects.Any(p => String.Compare(name, p.name, true, Tr) == 0))
                    throw new Problem("Bu adda bir proje zaten var.");
                projectId = Key();
                work.projects.Add(new Project { id = projectId, name = name, icon = ReadProjectIcon(request, null) });
                work.revision = checked(work.revision + 1);
                stream = work; target = WorkFile;
                break;
            case "editProject":
            {
                projectId = Field(request, "id", 128);
                var existing = work.projects.Find(p => p.id == projectId);
                if (existing == null) throw new Problem("Proje bulunamadı.");
                string editedName = request.ContainsKey("name") ? Field(request, "name", 80) : existing.name;
                if (work.projects.Any(p => p.id != projectId && String.Compare(editedName, p.name, true, Tr) == 0))
                    throw new Problem("Bu adda bir proje zaten var.");
                string editedIcon = ReadProjectIcon(request, existing.icon);
                if (editedName == existing.name && editedIcon == existing.icon) break;
                existing.name = editedName;
                existing.icon = editedIcon;
                work.revision = checked(work.revision + 1);
                stream = work; target = WorkFile;
                break;
            }
            case "saveTask":
                taskId = SaveTask(Child(request, "task"), work);
                if (taskId != null)
                {
                    work.revision = checked(work.revision + 1);
                    stream = work; target = WorkFile;
                }
                else taskId = Field(Child(request, "task"), "id", 128);
                break;
            case "saveNote":
                noteId = SaveNote(Child(request, "note"), work, notes);
                if (noteId != null)
                {
                    notes.revision = checked(notes.revision + 1);
                    stream = notes; target = NotesFile;
                }
                else noteId = Field(Child(request, "note"), "id", 128);
                break;
            case "deleteNote":
                noteId = Field(request, "id", 128);
                Note old = notes.notes.Find(n => n.id == noteId);
                if (old == null || old.version != Version(request)) throw new Problem(Conflict);
                notes.notes.Remove(old);
                notes.revision = checked(notes.revision + 1);
                stream = notes; target = NotesFile;
                break;
            case "backup":
                backupPath = Backup();
                break;
        }
        var data = new {
            revision = checked(work.revision + facts.revision + notes.revision),
            work.projects, work.tasks, facts.milestones, notes.notes, work.history
        };
        // Serialize first so a failed response cannot leave a hidden successful write.
        string result = Json().Serialize(new { ok = true, data, taskId, noteId, projectId, backupPath });
        if (target != null) Commit(target, stream);
        return result;
    }

    private static Map Child(Map request, string field)
    {
        object value;
        if (request == null || !request.TryGetValue(field, out value) || !(value is Map))
            throw new Problem("Gönderilen kayıt eksik.");
        return (Map)value;
    }
    private static string Field(Map request, string field, int length, bool empty = false, bool multiline = false)
    {
        object raw;
        if (request == null || !request.TryGetValue(field, out raw) || !(raw is string))
            throw new Problem("Kayıt için gerekli bir alan eksik.");
        string value = (string)raw;
        if (!multiline) value = value.Trim();
        if (!empty && String.IsNullOrWhiteSpace(value)) throw new Problem("Zorunlu alanları doldurun.");
        if (value.Length > length) throw new Problem("Bu alan en fazla " + length + " karakter olabilir.");
        if (value.Any(c => Char.IsControl(c) && !(multiline && (c == '\n' || c == '\t' || c == '\r'))))
            throw new Problem("Metinde desteklenmeyen bir karakter var.");
        Utf8.GetByteCount(value);
        return value;
    }
    private static int Version(Map item)
    {
        object version;
        if (!item.TryGetValue("version", out version) || !(version is int) || (int)version < 1)
            throw new Problem(Conflict);
        return (int)version;
    }
    private static string EditId(Map item)
    {
        string id = item.ContainsKey("id") ? Field(item, "id", 128, true) : "";
        object version;
        if (id == "" && item.TryGetValue("version", out version) && !Object.Equals(version, 0))
            throw new Problem(Conflict);
        return id;
    }

    private static readonly HashSet<string> ProjectIcons = new HashSet<string>(StringComparer.Ordinal) { "briefcase", "folder", "clipboard", "check-circle", "calendar", "flag", "target", "clock", "kanban", "pin", "people", "archive", "wallet", "coins", "banknote", "card", "receipt", "bank", "trend-up", "pie", "calculator", "scale", "percent", "code", "terminal", "laptop", "chip", "server", "database", "cloud", "wifi", "network", "bug", "phone", "palette", "brush", "pen", "camera", "film", "image", "music", "mic", "cube", "layers", "layout", "cart", "store", "bag", "package", "truck", "barcode", "megaphone", "ticket", "warehouse", "shield-check", "book", "graduation", "flask", "microscope", "atom", "lightbulb", "bookmark", "notebook", "compass", "ruler", "telescope", "mail", "chat", "send", "bell", "globe", "link", "file-text", "newspaper", "hash", "presentation", "headphones", "activity", "dumbbell", "ball", "mountain", "map", "location", "heart", "leaf", "bolt", "sun", "trophy" };
    private static string ReadProjectIcon(Map request, string fallback)
    {
        if (!request.ContainsKey("icon"))
            return fallback;
        object raw;
        if (!request.TryGetValue("icon", out raw) || !(raw is string) || !ProjectIcons.Contains((string)raw))
            throw new Problem("Bu proje simgesi desteklenmiyor.");
        return (string)raw;
    }

    private static bool IsStatus(string s) { return s == "active" || s == "blocked" || s == "waiting" || s == "done"; }
    private static bool IsPriority(string p) { return p == "high" || p == "normal" || p == "low"; }
    private static string Describe(string value)
    {
        switch (value)
        {
            case "active": return Program.Text("Devam ediyor","Active");
            case "blocked": return Program.Text("Engellendi","Blocked");
            case "waiting": return Program.Text("Bekliyor","Waiting");
            case "done": return Program.Text("Tamamlandı","Completed");
            case "high": return Program.Text("Yüksek","High");
            case "normal": return Program.Text("Normal","Normal");
            case "low": return Program.Text("Düşük","Low");
            default: throw new Problem("Durum veya öncelik geçersiz.");
        }
    }

    private static string SaveTask(Map item, Work work)
    {
        string id = EditId(item);
        TaskItem old = work.tasks.Find(t => t.id == id);
        if (id != "" && (old == null || old.version != Version(item))) throw new Problem(Conflict);
        var task = new TaskItem {
            id = old == null ? Key() : old.id,
            projectId = Field(item, "projectId", 128),
            title = Field(item, "title", 160),
            status = Field(item, "status", 16),
            priority = Field(item, "priority", 16),
            next = old == null && !item.ContainsKey("next") ? "" : Field(item, "next", 2000, true, true),
            blocker = old == null && !item.ContainsKey("blocker") ? "" : Field(item, "blocker", 2000, true, true),
            version = old == null ? 1 : checked(old.version + 1)
        };
        if (!work.projects.Exists(p => p.id == task.projectId)) throw new Problem("Önce bir proje seçin.");
        if (!IsStatus(task.status) || !IsPriority(task.priority)) throw new Problem("Durum veya öncelik geçersiz.");
        string summary;
        if (old == null)
        {
            work.tasks.Add(task);
            summary = "“" + task.title + Program.Text("” görevi eklendi.","” task added.");
        }
        else
        {
            if (old.projectId != task.projectId) throw new Problem("Görev, geçmişinin bulunduğu projede kalmalı.");
            var changes = new List<string>();
            if (task.title != old.title) changes.Add(Program.Text("Yeni başlık “","New title “") + task.title + "”");
            if (task.status != old.status) changes.Add(Describe(old.status) + " → " + Describe(task.status));
            if (task.priority != old.priority) changes.Add(Program.Text("Öncelik ","Priority ") + Describe(old.priority) + " → " + Describe(task.priority));
            if (task.next != old.next) changes.Add(Program.Text("Sonraki adım güncellendi","Next step updated"));
            if (task.blocker != old.blocker) changes.Add(String.IsNullOrWhiteSpace(task.blocker) ? Program.Text("Engel kaldırıldı","Blocker cleared") : Program.Text("Engel bilgisi güncellendi","Blocker updated"));
            if (changes.Count == 0) return null;
            work.tasks[work.tasks.IndexOf(old)] = task;
            summary = "“" + old.title + "” — " + String.Join(". ", changes) + ".";
        }
        work.history.Insert(0, new History { taskId = task.id, date = Now(), title = summary });
        return task.id;
    }

    private static string SaveNote(Map item, Work work, PrivateNotes notes)
    {
        string id = EditId(item);
        Note old = notes.notes.Find(n => n.id == id);
        if (id != "" && (old == null || old.version != Version(item))) throw new Problem(Conflict);
        var note = new Note {
            id = old == null ? Key() : old.id,
            projectId = Field(item, "projectId", 128, true),
            title = Field(item, "title", 160),
            body = Field(item, "body", 50000, true, true),
            updated = Now(),
            version = old == null ? 1 : checked(old.version + 1)
        };
        if (note.projectId != "" && !work.projects.Exists(p => p.id == note.projectId))
            throw new Problem("Notun bağlı olduğu proje bulunamadı.");
        if (old != null && old.projectId == note.projectId && old.title == note.title && old.body == note.body)
            return null;
        if (old != null) notes.notes.Remove(old);
        notes.notes.Insert(0, note);
        return note.id;
    }

    private static DateTimeOffset ParseDate(string date)
    {
        DateTimeOffset value;
        string[] formats = {
            "yyyy-MM-dd'T'HH:mm:sszzz", "yyyy-MM-dd'T'HH:mm:ss.FFFFFFFzzz",
            "yyyy-MM-dd'T'HH:mm:ss'Z'", "yyyy-MM-dd'T'HH:mm:ss.FFFFFFF'Z'"
        };
        if (!DateTimeOffset.TryParseExact(date, formats, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out value) ||
            value == default(DateTimeOffset))
            throw new Problem("Tarih, saat ve saat dilimi birlikte gerekli.");
        return value;
    }
    private string AddMilestone(Map item, Work work, Facts facts)
    {
        if (item.Count != 6) throw new Problem("Gelişme kaydındaki alanları kontrol edin.");
        var m = new Milestone {
            id = Field(item, "id", 128),
            projectId = Field(item, "projectId", 128),
            taskId = Field(item, "taskId", 128),
            title = Field(item, "title", 160),
            evidence = Field(item, "evidence", 4000, false, true),
            date = ParseDate(Field(item, "date", 64)).ToLocalTime().ToString("o", CultureInfo.InvariantCulture)
        };
        if (!IdPattern.IsMatch(m.id)) throw new Problem("Gelişme kimliği geçersiz.");
        if (!work.tasks.Exists(t => t.id == m.taskId && t.projectId == m.projectId))
            throw new Problem("Görev ile proje eşleşmiyor.");
        Milestone old = facts.milestones.Find(f => f.id == m.id);
        if (old != null)
        {
            if (old.projectId != m.projectId || old.taskId != m.taskId || old.title != m.title ||
                old.evidence != m.evidence || old.date == null || ParseDate(old.date) != ParseDate(m.date))
                throw new Problem("Bu gelişme kimliği daha önce farklı bir kayıt için kullanıldı.");
        }
        else
        {
            facts.milestones.Insert(0, m);
            facts.revision = checked(facts.revision + 1);
            Commit(FactsFile, facts);
        }
        return Json().Serialize(new { ok = true, added = old == null, m.id });
    }

    private static bool Keys(IEnumerable<string> ids)
    {
        var distinct = new HashSet<string>();
        return ids.All(key => key != null && IdPattern.IsMatch(key) && distinct.Add(key));
    }
    private static bool Label(string value, int size)
    {
        return !String.IsNullOrWhiteSpace(value) && value.Length <= size;
    }
    private static bool ValidWork(Work w)
    {
        if (w.schema != 1 || w.revision < 1 || w.projects.Count == 0 ||
            !Keys(w.projects.Select(p => p.id)) || !Keys(w.tasks.Select(t => t.id))) return false;
        var projects = new HashSet<string>(w.projects.Select(p => p.id));
        var tasks = new HashSet<string>(w.tasks.Select(t => t.id));
        return w.projects.All(p => Label(p.name, 80) && (p.icon == null || ProjectIcons.Contains(p.icon))) &&
            w.tasks.All(t => projects.Contains(t.projectId) && Label(t.title, 160) &&
                IsStatus(t.status) && IsPriority(t.priority) && t.version > 0 &&
                t.next.Length <= 2000 && t.blocker.Length <= 2000) &&
            w.history.All(h => tasks.Contains(h.taskId) && Label(h.title, 1000) && ParseDate(h.date) != default(DateTimeOffset));
    }
    private static bool ValidFacts(Facts f, Work work)
    {
        if (f.schema != 1 || f.revision < 1 || !Keys(f.milestones.Select(m => m.id))) return false;
        var tasks = work.tasks.ToDictionary(t => t.id, t => t.projectId);
        return f.milestones.All(m => tasks[m.taskId] == m.projectId && Label(m.title, 160) &&
            Label(m.evidence, 4000) && (m.date == null || ParseDate(m.date) != default(DateTimeOffset)));
    }
    private static bool ValidNotes(PrivateNotes n, Work w)
    {
        if (n.schema != 1 || n.revision < 1 || !Keys(n.notes.Select(t => t.id))) return false;
        var projects = new HashSet<string>(w.projects.Select(p => p.id)) { "" };
        return n.notes.All(t => projects.Contains(t.projectId) && t.version > 0 &&
            Label(t.title, 160) && t.body.Length <= 50000 && ParseDate(t.updated) != default(DateTimeOffset));
    }

    private T Load<T>(string file, Func<T, bool> valid) where T : class
    {
        string path = Path.Combine(live, file);
        try
        {
            if (new FileInfo(path).Length <= Limit * 4L)
            {
                T data = Json().Deserialize<T>(File.ReadAllText(path, Utf8));
                if (data != null && valid(data)) return data;
            }
        }
        catch (FileNotFoundException) { }
        catch (IOException) { throw; }
        catch (UnauthorizedAccessException) { throw; }
        catch (Exception) { }
        throw new Problem(file + " okunamadı. Kayıtlar değiştirilmedi. Kurtarma adımlarını izleyin.");
    }
    private static void Durable(string path, byte[] bytes)
    {
        using (var fs = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None,
                                       8192, FileOptions.WriteThrough))
        {
            fs.Write(bytes, 0, bytes.Length);
            fs.Flush(true);
        }
    }
    private static byte[] Encode(object stream)
    {
        return Utf8.GetBytes(Json().Serialize(stream));
    }
    private void Commit(string file, object stream)
    {
        string current = Path.Combine(live, file);
        string pending = Path.Combine(live, Key() + ".tmp");
        byte[] bytes = Encode(stream);
        try
        {
            Durable(pending, bytes);
            File.Replace(pending, current, current + ".onceki");
        }
        finally
        {
            try { File.Delete(pending); } catch (IOException) { } catch (UnauthorizedAccessException) { }
        }
    }
    private string Backup()
    {
        string parent = Path.Combine(directory, "Yedekler");
        string id = Key();
        string destination = Path.Combine(parent, DateTime.Now.ToString("yyyyMMdd-HHmmss-fff", CultureInfo.InvariantCulture) + "-" + id.Substring(0, 8));
        string stage = Path.Combine(parent, "." + id + ".tmp");
        Directory.CreateDirectory(stage);
        foreach (string file in Files)
            Durable(Path.Combine(stage, file), File.ReadAllBytes(Path.Combine(live, file)));
        Directory.Move(stage, destination);
        return destination;
    }

    // The lock file doubles as a marker to avoid seeding over a missing data folder.
    // Publish all three initial files with a single rename on the same volume.
    private void Initialize(FileStream gate)
    {
        if (!Directory.Exists(live))
        {
            if (gate.Length != 0)
                throw new Problem("Veri klasörü bulunamadı. Yeni kayıt oluşturulmadı. Yedeğinizi geri yükleyin.");
            string stage = Path.Combine(directory, "." + Key() + ".tmp");
            Directory.CreateDirectory(stage);
            Durable(Path.Combine(stage, WorkFile), Encode(InitialWork()));
            Durable(Path.Combine(stage, FactsFile), Encode(InitialFacts()));
            Durable(Path.Combine(stage, NotesFile), Encode(new PrivateNotes {
                schema = 1, revision = 1, notes = new List<Note>()
            }));
            Directory.Move(stage, live);
        }
        if (gate.Length == 0)
        {
            gate.WriteByte(1);
            gate.Flush(true);
        }
    }


    private static Work InitialWork() => new Work {
        schema=1, revision=1,
        projects=new List<Project>{new Project{id="workspace",name=Program.Text("Çalışma alanım","My workspace")}},
        tasks=new List<TaskItem>(), history=new List<History>()
    };
    private static Facts InitialFacts() => new Facts { schema=1, revision=1, milestones=new List<Milestone>() };


    sealed class ProposalItem { public string id,title,detail,priority; }
    sealed class Proposal
    {
        public string kind, target, token, name;
        public int revision;
        public int taskVersion; public DateTime expires;
        public List<ProposalItem> rows;
    }
    Proposal pendingProposal;
    static readonly Regex AgentLex = new Regex(@"\G[ \t\r\n]*(?:(""(?:[^""\\\x00-\x1f]|\\[""\\/bfnrt]|\\u[0-9a-fA-F]{4})*"")|([{}\[\],:]))",
        RegexOptions.CultureInvariant, TimeSpan.FromSeconds(1));
    // Strict, bounded JSON subset: no duplicate keys, no numbers, booleans, null or arbitrary types.
    static void CheckAgentJson(string raw)
    {
        if (String.IsNullOrWhiteSpace(raw) || raw.Length > 32768 || Utf8.GetByteCount(raw)>65536)
            throw new Problem("Öneri boş veya 64 KB sınırını aşıyor.");
        var tokens=new List<string>(); int at=0;
        while(at<raw.Length) {
            var m=AgentLex.Match(raw,at);
            if(!m.Success) {
                if(!raw.Substring(at).All(c=>c==' '||c=='\r'||c=='\t'||c=='\n')) throw new Problem("Öneri geçerli JSON biçiminde değil.");
                break;
            }
            tokens.Add(m.Groups[1].Success?m.Groups[1].Value:m.Groups[2].Value);
            if(tokens.Count>800)throw new Problem("Öneride çok fazla alan var.");
            at+=m.Length;
        }
        int p=0;
        CheckAgentValue(tokens,ref p,0);
        if(p!=tokens.Count)throw new Problem("Öneriden sonra beklenmedik metin var.");
    }
    static string AgentTake(List<string> t,ref int p)
    {
        if(p>=t.Count)throw new Problem("Önerinin sonu eksik.");
        return t[p++];
    }
    static void CheckAgentValue(List<string> t,ref int p,int depth)
    {
        if(depth>4)throw new Problem("Öneri gereğinden fazla iç içe.");
        string v=AgentTake(t,ref p);
        if(v.StartsWith("\""))return;
        if(v=="{"){
            if(p<t.Count&&t[p]=="}"){p++;return;}
            var seen=new HashSet<string>(StringComparer.Ordinal);
            for(;;){
                string key=AgentTake(t,ref p);
                if(!key.StartsWith("\"")||!seen.Add(Json().Deserialize<string>(key))||AgentTake(t,ref p)!=":")
                    throw new Problem("Öneride geçersiz veya tekrarlanan alan var.");
                CheckAgentValue(t,ref p,depth+1);
                string end=AgentTake(t,ref p);
                if(end=="}")return;if(end!=",")throw new Problem("Öneri nesnesi geçersiz.");
            }
        }
        if(v=="["){
            if(p<t.Count&&t[p]=="]"){p++;return;}
            for(;;){
                CheckAgentValue(t,ref p,depth+1);
                string end=AgentTake(t,ref p);
                if(end=="]")return;if(end!=",")throw new Problem("Öneri listesi geçersiz.");
            }
        }
        throw new Problem("Öneride yalnızca metin ve tanımlı kayıtlar kullanılabilir.");
    }
    static void AgentKeys(Map m, params string[] keys)
    {
        if(m==null||m.Count!=keys.Length||!keys.All(m.ContainsKey))throw new Problem("Öneride eksik veya desteklenmeyen alan var.");
    }
    static IEnumerable<object> AgentList(object o)
    {
        var rows=o as System.Collections.IList;
        if(rows==null||rows.Count<1||rows.Count>20)throw new Problem("Tek öneri 1–20 kayıt içermeli.");
        return rows.Cast<object>();
    }
    Proposal ReadProposal(string raw,string target, Work currentWork, Facts currentFacts)
    {
        CheckAgentJson(raw);
        var doc=Json().DeserializeObject(raw) as Map; AgentKeys(doc,"schema","kind","items");
        if(Field(doc,"schema",50)!="zentra-hub.proposal.v1")throw new Problem("Öneri sürümü desteklenmiyor.");
        string kind=Field(doc,"kind",12);
        if(kind!="tasks"&&kind!="milestones")throw new Problem("Bu öneri türü desteklenmiyor.");
        var project=kind=="tasks"?currentWork.projects.Find(x=>x.id==target):null;
        var task=kind=="milestones"?currentWork.tasks.Find(x=>x.id==target):null;
        if(project==null&&task==null)throw new Problem("Panoda geçerli bir hedef seçin.");
        var req=new Proposal{kind=kind,target=target,name=project?.name??task.title,token=Key(),expires=DateTime.UtcNow.AddMinutes(8),
            revision=kind=="tasks"?currentWork.revision:currentFacts.revision,taskVersion=task?.version??0,rows=new List<ProposalItem>()};
        var seen=new HashSet<string>(StringComparer.Ordinal);
        foreach(object x in AgentList(doc["items"])){
            var row=x as Map;
            if(kind=="tasks") AgentKeys(row,"id","title","next","priority"); else AgentKeys(row,"id","title","evidence");
            Guid id;
            if(!Guid.TryParseExact(Field(row,"id",36),"D",out id)||id==Guid.Empty||!seen.Add(id.ToString("N")))
                throw new Problem("Her kayıt için benzersiz UUID gerekli.");
            string priority=kind=="tasks"?Field(row,"priority",8):"";
            if(kind=="tasks"&&!IsPriority(priority))throw new Problem("Görev önceliği geçersiz.");
            req.rows.Add(new ProposalItem{id="ai-"+id.ToString("N"),title=Field(row,"title",160),
                detail=kind=="tasks"?Field(row,"next",2000,true,true):Field(row,"evidence",4000,false,true), priority=priority});
        }
        return req;
    }
    public string HandleAgent(Map request,string op)
    {
        try{
            if(op=="agentCancel"){pendingProposal=null;return Json().Serialize(new{ok=true});}
            Directory.CreateDirectory(directory);
            using(var gate=Lock()){
                Initialize(gate);
                var w=Load<Work>(WorkFile,ValidWork);
                var f=Load<Facts>(FactsFile,x=>ValidFacts(x,w));
                if(op=="agentPreview"){
                    pendingProposal=null;
                    AgentKeys(request,"op","raw","target");
                    var staged=ReadProposal(Field(request,"raw",32768,false,true),Field(request,"target",128),w,f);
                    pendingProposal=staged;
                    return Json().Serialize(new{ok=true,token=staged.token,kind=staged.kind,target=staged.name,rows=staged.rows});
                }
                AgentKeys(request,"op","token","checked","verified");
                var p=pendingProposal; pendingProposal=null;
                if(op!="agentApply"||p==null||p.expires<DateTime.UtcNow||p.token!=Field(request,"token",40))
                    throw new Problem("Önizleme geçersiz veya süresi dolmuş. Yeniden önizleyin.");
                var picked=new HashSet<string>(StringComparer.Ordinal);
                foreach(object id in AgentList(request["checked"])){
                    string code=id as string;
                    if(code==null||!picked.Add(code)||!p.rows.Any(i=>i.id==code))throw new Problem("Seçim önizlemeyle eşleşmiyor.");
                }
                int added=0,skipped=0;
                if(p.kind=="tasks"){
                    if(w.revision!=p.revision||!w.projects.Any(x=>x.id==p.target))throw new Problem("Proje değişti. Yeniden önizleyin.");
                    foreach(var item in p.rows.Where(x=>picked.Contains(x.id))){
                        var existing=w.tasks.Find(x=>x.id==item.id);
                        if(existing!=null){
                            if(existing.projectId!=p.target||existing.title!=item.title||existing.next!=item.detail||existing.priority!=item.priority)
                                throw new Problem("Aynı öneri kimliği başka bir kayıtla eşleşiyor.");
                            skipped++;continue;
                        }
                        var created=SaveTask(new Map{{"projectId",p.target},{"title",item.title},{"status","active"},{"priority",item.priority},{"next",item.detail}},w);
                        w.tasks.Find(x=>x.id==created).id=item.id;
                        w.history.First(x=>x.taskId==created).taskId=item.id;
                        added++;
                    }
                    if(!ValidWork(w))throw new Problem("Proje doğrulaması başarısız; hiçbir kayıt yazılmadı.");
                    var response=Json().Serialize(new{ok=true,added,skipped});
                    if(added>0){w.revision=checked(w.revision+1);Commit(WorkFile,w);}
                    return response;
                }
                if(!Object.Equals(request["verified"],true))throw new Problem("Gelişme için açık doğrulama gerekli.");
                var task=w.tasks.Find(x=>x.id==p.target);
                if(f.revision!=p.revision||task==null||task.title!=p.name||task.version!=p.taskVersion)throw new Problem("Görev veya gelişmeler değişti. Yeniden önizleyin.");
                foreach(var item in p.rows.Where(x=>picked.Contains(x.id))){
                    var old=f.milestones.Find(x=>x.id==item.id);
                    if(old!=null){
                        if(old.taskId!=task.id||old.projectId!=task.projectId||old.title!=item.title||old.evidence!=item.detail)
                            throw new Problem("Aynı öneri kimliği başka bir kayıtla eşleşiyor.");
                        skipped++;continue;
                    }
                    f.milestones.Insert(0,new Milestone{id=item.id,projectId=task.projectId,taskId=task.id,title=item.title,evidence=item.detail,date=Now()});
                    added++;
                }
                if(!ValidFacts(f,w))throw new Problem("Gelişme doğrulaması başarısız; hiçbir kayıt yazılmadı.");
                var ack=Json().Serialize(new{ok=true,added,skipped});
                if(added>0){f.revision=checked(f.revision+1);Commit(FactsFile,f);}
                return ack;
            }
        }
        catch(Problem e){return Error(e.Message);}
        catch{return Error("Öneri işlenemedi. Biçimi ve hedefi kontrol edin.");}
    }

}
