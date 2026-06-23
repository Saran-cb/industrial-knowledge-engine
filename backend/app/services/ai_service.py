# import logging
# import numpy as np
# from openai import OpenAI
# from app.core.config import settings

# logger = logging.getLogger(__name__)

# # Initialize local embedding model
# try:
#     logger.info("Initializing SentenceTransformer model...")
#     from sentence_transformers import SentenceTransformer
#     # This downloads the model locally on first run and caches it
#     embedding_model = SentenceTransformer(settings.EMBEDDING_MODEL_NAME)
#     logger.info("SentenceTransformer model loaded successfully.")
# except BaseException as e:
#     logger.error(f"Failed to load SentenceTransformer model (possibly blocked by system security policy): {e}")
#     embedding_model = None

# # Initialize OpenAI client
# client = None
# if settings.OPENAI_API_KEY:
#     client = OpenAI(
#         api_key=settings.OPENAI_API_KEY,
#         base_url=settings.OPENAI_API_BASE
#     )

# def get_embedding(text: str) -> list[float]:
#     """
#     Computes text embeddings. Uses local SentenceTransformer.
#     """
#     if not text.strip():
#         return [0.0] * settings.EMBEDDING_DIMENSION
        
#     if embedding_model:
#         emb = embedding_model.encode(text)
#         return emb.tolist()
#     else:
#         # Emergency dummy vector
#         return [0.0] * settings.EMBEDDING_DIMENSION

# def generate_rag_answer(question: str, contexts: list[dict]) -> str:
#     """
#     Given a question and a list of contexts:
#     - Omit hallucinations
#     - If empty context, return "No relevant information found in project records."
#     """
#     if not contexts:
#         return "No relevant information found in project records."
        
#     context_str = ""
#     for idx, c in enumerate(contexts):
#         source_title = c.get("source_title", "Unknown Source")
#         version_name = f" v{c.get('version')}" if c.get("version") else ""
#         content = c.get("content", "")
#         context_str += f"--- Source {idx+1}: {source_title}{version_name} ---\n{content}\n\n"

#     system_prompt = (
#         "You are an expert industrial assistant. You will answer the user's question using ONLY the provided contexts.\n"
#         "Guidelines:\n"
#         "1. Strictly use the provided contexts to answer the question.\n"
#         "2. Do not hallucinate or make up details.\n"
#         "3. If the context does not contain the answer, reply exactly with: 'No relevant information found in project records.'\n"
#         "4. Quote sources (like document titles or troubleshooting IDs) where applicable in your answer."
#     )

#     user_prompt = f"Question: {question}\n\nContexts:\n{context_str}"

#     if client and settings.OPENAI_API_KEY:
#         try:
#             response = client.chat.completions.create(
#                 model=settings.OPENAI_MODEL,
#                 messages=[
#                     {"role": "system", "content": system_prompt},
#                     {"role": "user", "content": user_prompt}
#                 ],
#                 temperature=0.0
#             )
#             return response.choices[0].message.content
#         except Exception as e:
#             logger.error(f"Error calling OpenAI API: {e}")
#             return _generate_local_fallback_answer(question, contexts)
#     else:
#         return _generate_local_fallback_answer(question, contexts)

# def _generate_local_fallback_answer(question: str, contexts: list[dict]) -> str:
#     """
#     Local fallback synthesizer that generates a smart synthesis without external APIs.
#     """
#     # Simply perform a smart match or merge of the texts
#     # Look for common industrial terms
#     matched_contexts = []
#     q_words = set(question.lower().split())
    
#     for c in contexts:
#         content = c.get("content", "")
#         # Score relevance
#         score = sum(1 for w in q_words if w in content.lower())
#         if score > 0:
#             matched_contexts.append((score, c))
            
#     if not matched_contexts:
#         # Sort and take the best context as response
#         matched_contexts = [(1, c) for c in contexts]
        
#     matched_contexts.sort(reverse=True, key=lambda x: x[0])
    
#     response = "### Synthesized Answer (Offline Mode)\n\n"
#     response += f"Based on {len(matched_contexts)} project source(s):\n\n"
    
#     for score, c in matched_contexts[:3]:
#         source_title = c.get("source_title", "Unknown Source")
#         content = c.get("content", "")
#         # Get first 3 sentences
#         sentences = [s.strip() for s in content.split(".") if s.strip()]
#         snippet = ". ".join(sentences[:4]) + "."
#         response += f"- **{source_title}**:\n  > \"{snippet}\"\n\n"
        
#     return response



#####################---------#########################
import logging
import numpy as np
# from sentence_transformers import SentenceTransformer
from openai import OpenAI
from app.core.config import settings
logger = logging.getLogger(__name__)
_embedding_model = None
_model_initialized = False

# Initialize OpenAI client
client = None
if settings.OPENAI_API_KEY:
    client = OpenAI(
        api_key=settings.OPENAI_API_KEY,
        base_url=settings.OPENAI_API_BASE
    )

def get_embedding(text: str) -> list[float]:
    """
    Computes text embeddings. Uses local SentenceTransformer (lazy loaded).
    """
    global _embedding_model, _model_initialized
    if not text.strip():
        return [0.0] * settings.EMBEDDING_DIMENSION
        
    if not _model_initialized:
        _model_initialized = True
        try:
            logger.info("Lazy loading SentenceTransformer model...")
            from sentence_transformers import SentenceTransformer
            _embedding_model = SentenceTransformer(settings.EMBEDDING_MODEL_NAME)
            logger.info("SentenceTransformer model loaded successfully.")
        except BaseException as e:
            logger.error(f"Failed to load SentenceTransformer model (possibly blocked by system security policy): {e}")
            _embedding_model = None
            
    if _embedding_model:
        emb = _embedding_model.encode(text)
        return emb.tolist()
    else:
        # Emergency dummy vector
        return [0.0] * settings.EMBEDDING_DIMENSION
def generate_rag_answer(question: str, contexts: list[dict]) -> str:
    """
    Given a question and a list of contexts:
    - Omit hallucinations
    - If empty context, return "No relevant information found in project records."
    """
    if not contexts:
        return "No relevant information found in project records."
        
    context_str = ""
    for idx, c in enumerate(contexts):
        source_title = c.get("source_title", "Unknown Source")
        version_name = f" v{c.get('version')}" if c.get("version") else ""
        content = c.get("content", "")
        context_str += f"--- Source {idx+1}: {source_title}{version_name} ---\n{content}\n\n"
    system_prompt = (
        "You are an expert industrial assistant. You will answer the user's question using ONLY the provided contexts.\n"
        "Guidelines:\n"
        "1. Strictly use the provided contexts to answer the question.\n"
        "2. Do not hallucinate or make up details.\n"
        "3. If the context does not contain the answer, reply exactly with: 'No relevant information found in project records.'\n"
        "4. Quote sources (like document titles or troubleshooting IDs) where applicable in your answer."
    )
    user_prompt = f"Question: {question}\n\nContexts:\n{context_str}"
    if client and settings.OPENAI_API_KEY:
        try:
            response = client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=0.0
            )
            return response.choices[0].message.content
        except Exception as e:
            logger.error(f"Error calling OpenAI API: {e}")
            return _generate_local_fallback_answer(question, contexts)
    else:
        return _generate_local_fallback_answer(question, contexts)
def _generate_local_fallback_answer(question: str, contexts: list[dict]) -> str:
    """
    Local fallback synthesizer that generates a smart synthesis without external APIs.
    If the content is a table (contains '|'), it extracts matching rows and displays them as a Markdown table.
    Filters out irrelevant table contexts if a specific match was found in another context.
    """
    matched_contexts = []
    q_words = [w.lower() for w in question.lower().split() if len(w) > 2]
    if not q_words:
        q_words = [w.lower() for w in question.lower().split()]
        
    for c in contexts:
        content = c.get("content", "")
        # Score relevance
        score = sum(1 for w in q_words if w in content.lower())
        if score > 0:
            matched_contexts.append((score, c))
            
    if not matched_contexts:
        matched_contexts = [(1, c) for c in contexts]
        
    matched_contexts.sort(reverse=True, key=lambda x: x[0])
    
    # Filter generic terms to isolate specific search queries (e.g., "manna", "assam", "bidadi")
    generic_terms = {"si no", "site name", "ip", "name", "contact number", "contact", "teamviewerid", "teamviewerpassword", "anydeskid", "anydesk password", "system password", "status", "date", "password", "anydesk", "teamviewer", "system", "converter", "modbus", "gateway", "credential", "project"}
    specific_q_words = [w for w in q_words if w not in generic_terms]
    if not specific_q_words:
        specific_q_words = q_words
        
    context_matching_rows = {}
    any_has_specific_matches = False
    
    for idx, (score, c) in enumerate(matched_contexts):
        content = c.get("content", "")
        if "|" in content:
            lines = [line.strip() for line in content.split("\n") if line.strip()]
            header_line = None
            matching_rows = []
            
            # Find the header row
            for line in lines:
                if "|" in line:
                    if not header_line and any(term in line.lower() for term in ["si no", "name", "id", "password", "ip", "contact"]):
                        header_line = line
                    else:
                        if any(word in line.lower() for word in specific_q_words):
                            matching_rows.append(line)
                            any_has_specific_matches = True
                            
            if not header_line and lines:
                header_line = lines[0]
                
            context_matching_rows[idx] = (header_line, matching_rows)
            
    response = "### Synthesized Answer (Offline Mode)\n\n"
    rendered_sources_count = 0
    
    for idx, (score, c) in enumerate(matched_contexts):
        source_title = c.get("source_title", "Unknown Source")
        content = c.get("content", "")
        
        # Check if content has vertical bars (table structure)
        if "|" in content:
            header_line, matching_rows = context_matching_rows.get(idx, (None, []))
            
            # If another context had specific row matches, but this one didn't, skip it to prevent clutter
            if any_has_specific_matches and not matching_rows:
                continue
                
            # If no context had specific row matches, only display the first/best matched context's table
            if not any_has_specific_matches and rendered_sources_count > 0:
                continue
                
            if not matching_rows:
                # Fall back to showing all rows from this chunk
                lines = [line.strip() for line in content.split("\n") if line.strip()]
                for line in lines:
                    if "|" in line and line != header_line:
                        matching_rows.append(line)
                        
            if matching_rows:
                response += f"- **{source_title}**:\n\n"
                headers = [h.strip() for h in header_line.split("|") if h.strip()]
                response += "| " + " | ".join(headers) + " |\n"
                response += "| " + " | ".join(["---"] * len(headers)) + " |\n"
                for row in matching_rows[:5]:
                    cells = [cell.strip() for cell in row.split("|")]
                    if len(cells) < len(headers):
                        cells += [""] * (len(headers) - len(cells))
                    else:
                        cells = cells[:len(headers)]
                    response += "| " + " | ".join(cells) + " |\n"
                response += "\n"
                rendered_sources_count += 1
                continue
                
        # Standard text fallback
        if any_has_specific_matches and rendered_sources_count > 0 and not (source_title.startswith("Troubleshooting:") or source_title.startswith("Note:")):
            continue
            
        if source_title.startswith("Note:"):
            # Display notes exactly as they are written without splitting into bullet points
            response += f"- **{source_title}**:\n\n{content}\n\n"
            rendered_sources_count += 1
            continue
            
        sentences = [s.strip() for s in content.split("\n") if s.strip()]
        snippet = "\n  * ".join(sentences[:20])
        response += f"- **{source_title}**:\n  * {snippet}\n\n"
        rendered_sources_count += 1
        
    return response
