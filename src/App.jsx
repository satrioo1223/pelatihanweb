import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';
import { 
  Upload, 
  FileText, 
  Trash2, 
  Link, 
  ExternalLink, 
  Image as ImageIcon, 
  CheckCircle, 
  AlertCircle, 
  File, 
  Eye, 
  Loader2, 
  Copy, 
  FileDown 
} from 'lucide-react';

function App() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState(null);
  
  // Alert states
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  
  const fileInputRef = useRef(null);
  const BUCKET_NAME = 'uploads';

  // Fetch files from Supabase Storage
  const fetchFiles = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      
      const { data, error } = await supabase.storage
        .from(BUCKET_NAME)
        .list('', {
          limit: 100,
          sortBy: { column: 'created_at', order: 'desc' }
        });

      if (error) {
        throw error;
      }

      if (data) {
        // Enriched files with public URL and local file type determination
        const enrichedFiles = data.map(file => {
          const { data: urlData } = supabase.storage
            .from(BUCKET_NAME)
            .getPublicUrl(file.name);
            
          const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(file.name);
          const isPdf = /\.pdf$/i.test(file.name);
          
          return {
            ...file,
            publicUrl: urlData?.publicUrl || '',
            isImage,
            isPdf
          };
        });
        setFiles(enrichedFiles);
      }
    } catch (err) {
      console.error('Error fetching files:', err.message);
      setErrorMsg('Gagal mengambil daftar berkas dari Supabase: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  // Format file size
  const formatBytes = (bytes, decimals = 2) => {
    if (!bytes) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  // Handle Drag & Drop events
  const [isDragOver, setIsDragOver] = useState(false);
  
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };
  
  const handleDragLeave = () => {
    setIsDragOver(false);
  };
  
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  // Handle manual file selection
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  // Validate file type & size (Limit: 5MB)
  const validateAndSetFile = (file) => {
    setErrorMsg('');
    setSuccessMsg('');
    
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    const maxSizeBytes = 5 * 1024 * 1024; // 5MB

    if (!allowedTypes.includes(file.type)) {
      setErrorMsg('Tipe file tidak didukung! Pilih gambar (JPG/PNG) atau PDF.');
      setSelectedFile(null);
      return;
    }

    if (file.size > maxSizeBytes) {
      setErrorMsg('Ukuran file terlalu besar! Maksimal ukuran adalah 5MB.');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  // Handle file upload
  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    try {
      setUploading(true);
      setErrorMsg('');
      setSuccessMsg('');
      setUploadProgress(10); // Initial progress

      // Create a unique file name to avoid collisions
      const fileExt = selectedFile.name.split('.').pop();
      const baseName = selectedFile.name.substring(0, selectedFile.name.lastIndexOf('.'));
      const cleanBaseName = baseName.replace(/[^a-zA-Z0-9]/g, '_');
      const uniqueFileName = `${Date.now()}_${cleanBaseName}.${fileExt}`;

      // Uploading file
      setUploadProgress(30);
      const { data, error } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(uniqueFileName, selectedFile, {
          cacheControl: '3600',
          upsert: false
        });

      if (error) throw error;

      setUploadProgress(90);
      setSuccessMsg(`Berkas "${selectedFile.name}" berhasil diunggah!`);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      
      // Refresh file list
      await fetchFiles();
      setUploadProgress(100);
      
      // Clear success alert after 4 seconds
      setTimeout(() => {
        setSuccessMsg('');
      }, 4000);
      
    } catch (err) {
      console.error('Upload error:', err.message);
      setErrorMsg('Gagal mengunggah berkas: ' + err.message);
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 1000);
    }
  };

  // Delete file
  const handleDelete = async (fileName) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus berkas "${fileName}"?`)) {
      return;
    }

    try {
      setErrorMsg('');
      setSuccessMsg('');
      
      const { error } = await supabase.storage
        .from(BUCKET_NAME)
        .remove([fileName]);

      if (error) throw error;

      setSuccessMsg('Berkas berhasil dihapus!');
      await fetchFiles();

      setTimeout(() => {
        setSuccessMsg('');
      }, 3000);
    } catch (err) {
      console.error('Delete error:', err.message);
      setErrorMsg('Gagal menghapus berkas: ' + err.message);
    }
  };

  // Copy file link
  const copyToClipboard = (url, id) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId(null);
    }, 2000);
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <h1 className="gradient-title">Supabase File Vault</h1>
        <p className="subtitle">Unggah gambar (JPG/PNG) & dokumen PDF Anda dengan aman.</p>
      </header>

      {/* Main Dashboard */}
      <main className="dashboard-grid">
        
        {/* Left Side: Upload Control Panel */}
        <section className="card">
          <h2 className="card-title">
            <Upload size={20} className="text-primary" />
            Upload File Baru
          </h2>

          {/* Status Alerts */}
          {errorMsg && (
            <div className="alert alert-error" id="alert-error">
              <AlertCircle size={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="alert alert-success" id="alert-success">
              <CheckCircle size={18} />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleUpload}>
            <div className="form-group">
              <label className="form-label">Pilih Berkas Anda</label>
              
              <div 
                className={`upload-zone ${isDragOver ? 'drag-over' : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <div className="upload-icon-container">
                  <Upload size={28} className="text-secondary" />
                </div>
                <p className="upload-prompt">Tarik & Lepaskan berkas di sini</p>
                <p className="upload-hint">atau klik untuk memilih berkas</p>
                <input 
                  type="file" 
                  accept="image/jpeg,image/png,image/jpg,application/pdf"
                  onChange={handleFileChange}
                  ref={fileInputRef}
                  disabled={uploading}
                  id="file-input"
                />
              </div>
            </div>

            {/* Selected File Details */}
            {selectedFile && (
              <div className="file-preview-strip">
                <div className="file-info">
                  {selectedFile.type.startsWith('image/') ? (
                    <ImageIcon size={18} className="text-primary" />
                  ) : (
                    <FileText size={18} className="text-danger" />
                  )}
                  <div>
                    <p className="file-name" title={selectedFile.name}>{selectedFile.name}</p>
                    <span className="file-size">{formatBytes(selectedFile.size)}</span>
                  </div>
                </div>
                <button 
                  type="button" 
                  className="remove-btn" 
                  onClick={() => setSelectedFile(null)}
                  disabled={uploading}
                  title="Batal pilih"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )}

            {/* Upload Progress */}
            {uploading && (
              <div className="progress-container">
                <div className="progress-bar-bg">
                  <div 
                    className="progress-bar-fill" 
                    style={{ width: `${uploadProgress}%` }}
                  ></div>
                </div>
                <div className="progress-text">
                  <span>Mengunggah...</span>
                  <span>{uploadProgress}%</span>
                </div>
              </div>
            )}

            <button 
              type="submit" 
              className="btn-primary" 
              disabled={!selectedFile || uploading}
              id="upload-button"
            >
              {uploading ? (
                <>
                  <Loader2 size={18} className="spinner" />
                  <span>Mengirim Berkas...</span>
                </>
              ) : (
                <>
                  <Upload size={18} />
                  <span>Upload ke Supabase</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Right Side: Gallery & File List */}
        <section className="card" style={{ flexGrow: 1 }}>
          <div className="files-grid-container">
            <div className="gallery-header">
              <h2 className="card-title" style={{ marginBottom: 0 }}>
                <File size={20} className="text-secondary" />
                Daftar File Vault
              </h2>
              <span className="gallery-stats">
                {loading ? 'Memuat...' : `${files.length} Berkas`}
              </span>
            </div>

            {loading ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 0', gap: '1rem', color: 'var(--text-secondary)' }}>
                <Loader2 size={36} className="spinner text-primary" />
                <p>Mengambil berkas Anda...</p>
              </div>
            ) : files.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">
                  <File size={32} />
                </div>
                <h3>Belum ada berkas terunggah</h3>
                <p style={{ maxWidth: '280px', fontSize: '0.9rem' }}>Silakan gunakan panel di sebelah kiri untuk mengunggah gambar atau berkas PDF pertama Anda.</p>
              </div>
            ) : (
              <div className="files-grid" id="files-grid">
                {files.map((file) => (
                  <div className="file-card" key={file.id} id={`file-card-${file.id}`}>
                    
                    {/* Thumbnail / PDF placeholder */}
                    <div className="file-thumbnail-wrapper">
                      {file.isImage ? (
                        <img 
                          src={file.publicUrl} 
                          alt={file.name} 
                          className="thumbnail-image"
                          loading="lazy"
                        />
                      ) : (
                        <div className="thumbnail-placeholder">
                          <div className="pdf-icon-bg">
                            PDF
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Metadata & Actions */}
                    <div className="file-card-details">
                      <h4 className="file-card-name" title={file.name}>
                        {file.name.substring(file.name.indexOf('_') + 1)}
                      </h4>
                      <div className="file-card-meta">
                        <span>{formatBytes(file.metadata?.size)}</span>
                        <span>
                          {file.created_at ? new Date(file.created_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: '2-digit'
                          }) : '-'}
                        </span>
                      </div>

                      <div className="file-card-actions">
                        <a 
                          href={file.publicUrl} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="btn-action highlight"
                          title="Buka / Preview berkas di tab baru"
                          id={`view-btn-${file.id}`}
                        >
                          <Eye size={14} />
                          <span>Preview</span>
                        </a>

                        <button 
                          onClick={() => copyToClipboard(file.publicUrl, file.id)}
                          className="btn-action"
                          title="Salin tautan publik berkas"
                          id={`copy-btn-${file.id}`}
                        >
                          {copiedId === file.id ? (
                            <>
                              <CheckCircle size={14} className="text-success" />
                              <span className="text-success">Disalin!</span>
                            </>
                          ) : (
                            <>
                              <Copy size={14} />
                              <span>Salin Link</span>
                            </>
                          )}
                        </button>

                        <button 
                          onClick={() => handleDelete(file.name)}
                          className="btn-delete"
                          title="Hapus berkas dari storage"
                          id={`delete-btn-${file.id}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

      </main>
    </div>
  );
}

export default App;
