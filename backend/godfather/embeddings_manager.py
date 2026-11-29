import os
import json
import asyncio
from pathlib import Path
from typing import List, Dict, Any

from .config import settings
from .database import get_db

try:
    from sentence_transformers import SentenceTransformer
    import faiss
    import numpy as np
    EMBEDDINGS_AVAILABLE = True
except ImportError:
    EMBEDDINGS_AVAILABLE = False


class EmbeddingsPipeline:
    def __init__(self):
        self.model_name = "all-MiniLM-L6-v2"
        self.embedding_dim = 384
        self.embeddings_dir = settings.godfather_dir / "embeddings"
        self.index_path = self.embeddings_dir / "codebase.faiss"
        self.metadata_path = self.embeddings_dir / "metadata.json"
        
        self._model = None
        self._index = None
        self._metadata = {}
        self._lock = asyncio.Lock()
        
    def _init_system(self):
        if not EMBEDDINGS_AVAILABLE:
            return
            
        self.embeddings_dir.mkdir(parents=True, exist_ok=True)
        
        if self._model is None:
            self._model = SentenceTransformer(self.model_name)
            
        if self._index is None:
            if self.index_path.exists() and self.metadata_path.exists():
                try:
                    self._index = faiss.read_index(str(self.index_path))
                    with open(self.metadata_path, 'r', encoding='utf-8') as f:
                        self._metadata = json.load(f)
                except Exception as e:
                    print(f"[Embeddings] Failed to load index: {e}")
                    self._create_new_index()
            else:
                self._create_new_index()
                
    def _create_new_index(self):
        self._index = faiss.IndexFlatL2(self.embedding_dim)
        self._metadata = {}
        
    async def _save_index(self):
        if not EMBEDDINGS_AVAILABLE or self._index is None:
            return
            
        def _save():
            faiss.write_index(self._index, str(self.index_path))
            with open(self.metadata_path, 'w', encoding='utf-8') as f:
                json.dump(self._metadata, f)
                
        await asyncio.to_thread(_save)

    async def embed_file(self, path: str, content: str):
        if not EMBEDDINGS_AVAILABLE:
            return {"status": "skipped", "reason": "embeddings not available"}
            
        async with self._lock:
            self._init_system()
            
            lines = content.split('\n')
            chunks = []
            chunk_size = 50
            for i in range(0, len(lines), chunk_size):
                chunk_text = '\n'.join(lines[i:i+chunk_size])
                if chunk_text.strip():
                    chunks.append({
                        "path": path,
                        "start_line": i + 1,
                        "end_line": i + len(lines[i:i+chunk_size]),
                        "content": chunk_text
                    })
                    
            if not chunks:
                return {"status": "empty"}
                
            paths_to_keep = {k: v for k, v in self._metadata.items() if v['path'] != path}
            self._metadata = paths_to_keep
                
            texts = [c['content'] for c in chunks]
            
            def _encode():
                return self._model.encode(texts, normalize_embeddings=True)
                
            embeddings = await asyncio.to_thread(_encode)
            
            start_idx = self._index.ntotal
            self._index.add(np.array(embeddings).astype('float32'))
            
            for i, chunk in enumerate(chunks):
                self._metadata[str(start_idx + i)] = chunk
                
            await self._save_index()
            return {"status": "indexed", "chunks": len(chunks)}

    async def search(self, query: str, top_k: int = 5) -> List[Dict[str, Any]]:
        if not EMBEDDINGS_AVAILABLE:
            return []
            
        async with self._lock:
            self._init_system()
            
            if self._index.ntotal == 0:
                return []
                
            def _search():
                query_vector = self._model.encode([query], normalize_embeddings=True)
                distances, indices = self._index.search(np.array(query_vector).astype('float32'), top_k)
                return distances[0], indices[0]
                
            distances, indices = await asyncio.to_thread(_search)
            
            results = []
            seen_paths = set()
            for dist, idx in zip(distances, indices):
                idx_str = str(idx)
                if idx_str in self._metadata and idx != -1:
                    result = dict(self._metadata[idx_str])
                    result['score'] = float(dist)
                    
                    if result['path'] not in seen_paths:
                        results.append(result)
                        seen_paths.add(result['path'])
                    elif len(results) < top_k:
                        results.append(result)
                        
            return results[:top_k]

embeddings_pipeline = EmbeddingsPipeline()
