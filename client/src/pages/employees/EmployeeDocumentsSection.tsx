import { useState, useEffect, useRef } from "react";
import { Upload, ExternalLink, Trash2, FileText, CheckCircle } from "lucide-react";
import toast from "react-hot-toast";
import { useApiClient } from "../../hooks/useApiClient";
import { Button, Input } from "../../components/ui";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const SERVER_BASE = (() => {
  const apiUrl = import.meta.env.VITE_API_URL;
  if (!apiUrl) return 'http://localhost:5000';
  try {
    return new URL(apiUrl).origin;
  } catch {
    return apiUrl.replace(/\/api\/?$/, '');
  }
})();

const buildDocUrl = (url: string) =>
  url.startsWith('http://') || url.startsWith('https://')
    ? url
    : `${SERVER_BASE}${url.startsWith('/') ? '' : '/'}${url}`;

export function EmployeeDocumentsView({ employeeId }: { employeeId: string }) {
  const api = useApiClient();
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!employeeId) return;
    api.get(`/documents/${employeeId}`).then(res => {
      setDocuments(res.data?.data?.documents || []);
    }).catch(err => {
      console.error(err);
    }).finally(() => setLoading(false));
  }, [employeeId, api]);

  if (loading) return <div className="text-sm text-slate-500 py-2">Loading documents...</div>;
  if (documents.length === 0) return <div className="text-sm text-slate-500 py-2">No documents uploaded yet.</div>;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
      {documents.map((doc, idx) => {
        const fileUrl = buildDocUrl(doc.fileUrl);
        
        return (
          <div key={idx} className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
            <div className="p-2 bg-primary/10 text-primary rounded-lg">
              <FileText className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 capitalize">{doc.fieldName}</p>
              <p className="text-xs text-slate-500 truncate">{doc.originalName}</p>
            </div>
            <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="p-2 text-primary hover:bg-primary/10 rounded-lg transition-colors">
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        );
      })}
    </div>
  );
}

export function EmployeeDocumentsEdit({ employeeId }: { employeeId: string }) {
  const api = useApiClient();
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  
  // Dynamic upload states
  const [newDocName, setNewDocName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedField, setSelectedField] = useState<string | null>(null);

  const fetchDocs = () => {
    setLoading(true);
    api.get(`/documents/${employeeId}`).then(res => {
      setDocuments(res.data?.data?.documents || []);
    }).catch(err => console.error(err)).finally(() => setLoading(false));
  };

  useEffect(() => {
    if (employeeId) fetchDocs();
  }, [employeeId, api]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedField || !employeeId) return;
    
    if (file.size > MAX_FILE_SIZE) {
      toast.error(`Max 5MB allowed`);
      return;
    }

    setUploadingField(selectedField);
    const formData = new FormData();
    formData.append(selectedField, file);

    try {
      await api.post(`/documents/${employeeId}/upload`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Document uploaded successfully");
      setNewDocName(""); // clear input if it was a new doc
      fetchDocs();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to upload document");
    } finally {
      setUploadingField(null);
      setSelectedField(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (fieldName: string) => {
    if (!window.confirm(`Are you sure you want to delete ${fieldName}?`)) return;
    try {
      await api.delete(`/documents/${employeeId}/${fieldName}`);
      toast.success("Document deleted");
      fetchDocs();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete document");
    }
  };

  const triggerUpload = (fieldKey: string) => {
    if (!fieldKey.trim()) {
      toast.error("Please enter a document name first.");
      return;
    }
    setSelectedField(fieldKey.trim());
    setTimeout(() => fileInputRef.current?.click(), 0);
  };

  if (loading) return <div className="text-sm text-slate-500 py-2">Loading documents...</div>;

  return (
    <div className="space-y-4 mt-2">
      <input ref={fileInputRef} type="file" className="hidden" 
        accept=".pdf,.jpg,.jpeg,.png" 
        onChange={handleFileChange} 
      />
      
      {/* Existing Documents */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {documents.map(doc => {
          const isUploading = uploadingField === doc.fieldName;
          
          return (
            <div key={doc.fieldName} className="flex flex-col gap-2 p-3 rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900/30 dark:bg-emerald-900/10 transition-all">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400 rounded-lg">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 capitalize">{doc.fieldName}</p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 truncate flex items-center gap-1">
                    Uploaded: {doc.originalName}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2 mt-1">
                <Button type="button" size="sm" variant="outline" className="flex-1 text-xs py-1 h-7 bg-white dark:bg-slate-900" 
                  onClick={() => {
                    const url = buildDocUrl(doc.fileUrl);
                    window.open(url, "_blank");
                  }}>
                  <ExternalLink className="w-3 h-3 mr-1" /> View
                </Button>
                <Button type="button" size="sm" variant="outline" className="flex-1 text-xs py-1 h-7 bg-white dark:bg-slate-900" 
                  onClick={() => triggerUpload(doc.fieldName)} disabled={isUploading}>
                  {isUploading ? "..." : "Replace"}
                </Button>
                <Button type="button" size="sm" variant="ghost" className="px-2 text-red-500 hover:text-red-600 hover:bg-red-50 h-7" 
                  onClick={() => handleDelete(doc.fieldName)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Upload New Document */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
        <p className="text-xs font-semibold text-slate-500 mb-2 uppercase tracking-wide">Upload New Document</p>
        <div className="flex items-center gap-2">
          <Input 
            placeholder="e.g. Aadhaar Card, Experience Letter..." 
            value={newDocName}
            onChange={(e: any) => setNewDocName(e.target.value)}
            className="flex-1"
          />
          <Button 
            type="button" 
            variant="outline"
            className="shrink-0"
            onClick={() => triggerUpload(newDocName)}
            disabled={uploadingField === newDocName}
          >
            <Upload className="w-4 h-4 mr-2" />
            {uploadingField === newDocName ? "Uploading..." : "Choose & Upload"}
          </Button>
        </div>
      </div>
    </div>
  );
}
