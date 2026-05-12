"""
Redrob AI Campus Hackathon — Resume Matching Engine
Uses only Python standard library (math module).
"""

import math

# ─────────────────────────────────────────────────────────────────────────────
# SKILL_ALIASES (exact as provided in problem sheet — do not modify)
# ─────────────────────────────────────────────────────────────────────────────
SKILL_ALIASES = {
    # Languages
    "python": "python", "pyhton": "python",
    "java": "java",
    "javascript": "javascript", "javascrpit": "javascript", "js": "javascript",
    "typescript": "typescript", "typescrpit": "typescript",
    "c++": "cpp", "cpp": "cpp",
    "r": "r",
    "kotlin": "kotlin",
    # ML / Data
    "machinelearning": "machine_learning", "machine learning": "machine_learning",
    "ml": "machine_learning", "sklearn": "machine_learning",
    "deeplearning": "deep_learning", "deep learning": "deep_learning",
    "deep-learning": "deep_learning",
    "tensorflow": "tensorflow", "pytorch": "pytorch", "keras": "keras",
    "nlp": "nlp", "bert": "bert", "xgboost": "xgboost",
    "feature engineering": "feature_engineering",
    "statistics": "statistics", "stats": "statistics",
    "regression": "regression", "clustering": "clustering",
    "data-viz": "data_visualization", "data visualization": "data_visualization",
    "data viz": "data_visualization", "matplotlib": "data_visualization",
    "tableau": "data_visualization", "power-bi": "data_visualization",
    "power bi": "data_visualization", "powerbi": "data_visualization",
    "pandas": "pandas", "numpy": "numpy",
    # Web — Frontend
    "react": "react", "reacts": "react", "reactjs": "react",
    "vue": "vue", "vue.js": "vue", "vuejs": "vue",
    "redux": "redux", "tailwind": "tailwind",
    "html/css": "html_css", "html css": "html_css", "html": "html_css", "css": "html_css",
    "jest": "jest", "graphql": "graphql",
    # Web — Backend
    "node.js": "nodejs", "nodejs": "nodejs", "node js": "nodejs",
    "flask": "flask",
    "spring boot": "spring_boot", "springboot": "spring_boot",
    "rest api": "rest_api", "rest": "rest_api", "restapi": "rest_api",
    "microservices": "microservices",
    # Databases
    "sql": "sql",
    "mysql": "mysql", "mysq": "mysql",
    "postgresql": "postgresql", "postgres": "postgresql",
    "mongodb": "mongodb", "redis": "redis",
    # DevOps / Cloud
    "docker": "docker",
    "kubernetes": "kubernetes", "kubernates": "kubernetes", "k8s": "kubernetes",
    "ci/cd": "ci_cd", "cicd": "ci_cd", "ci cd": "ci_cd",
    "aws": "aws",
    # Mobile
    "android": "android", "firebase": "firebase",
    # CS Fundamentals
    "algorithms": "algorithms", "algoritms": "algorithms",
    "data structure": "data_structures", "data structures": "data_structures",
    "competitive programming": "competitive_programming",
    # Design
    "ui/ux": "ui_ux", "ui ux": "ui_ux", "figma": "figma",
}

# Multi-word phrases sorted longest-first so they match before single tokens
MULTI_WORD_PHRASES = sorted(
    [k for k in SKILL_ALIASES if " " in k or "-" in k],
    key=lambda x: len(x), reverse=True
)

# ─────────────────────────────────────────────────────────────────────────────
# DATASET
# ─────────────────────────────────────────────────────────────────────────────
RESUMES = [
    {"id": "01", "name": "Arjun Sharma",    "raw": "Pyhton, MachineLearning, SQL, pandas, numpy, Deep-learning"},
    {"id": "02", "name": "Priya Nair",      "raw": "JavaScrpit, Reacts, Node.JS, MongoDb, REST api, HTML/CSS"},
    {"id": "03", "name": "Rahul Gupta",     "raw": "Java, Spring Boot, MySql, Microservices, Docker, kubernates"},
    {"id": "04", "name": "Sneha Patel",     "raw": "Python, TensorFlow, Keras, NLP, BERT, data-viz, matplotlib"},
    {"id": "05", "name": "Vikram Singh",    "raw": "C++, Algoritms, Data Structure, competitive programming, python"},
    {"id": "06", "name": "Ananya Krishnan", "raw": "javascript, vue.js, python, flask, PostgreSQL, AWS, CI/CD"},
    {"id": "07", "name": "Karan Mehta",    "raw": "Python, Sklearn, XGboost, feature engineering, SQL, tableau"},
    {"id": "08", "name": "Deepika Rao",    "raw": "Java, Android, Kotlin, Firebase, REST, UI/UX, figma"},
    {"id": "09", "name": "Aditya Kumar",   "raw": "Reactjs, TypeScrpit, GraphQL, redux, tailwind, nodejs, jest"},
    {"id": "10", "name": "Meera Iyer",     "raw": "python, R, statistics, ML, regression, clustering, Power-BI"},
]

JDS = [
    {"id": "JD-1", "label": "Kakao (ML Engineer)",
     "raw": "Python, Machine Learning, Deep Learning, TensorFlow, PyTorch, SQL, Data Visualization, NLP, BERT, Feature Engineering, Statistics"},
    {"id": "JD-2", "label": "Naver (Backend Engineer)",
     "raw": "Java, Spring Boot, MySQL, PostgreSQL, Microservices, Docker, Kubernetes, REST API, CI/CD, Redis"},
    {"id": "JD-3", "label": "Line (Frontend Engineer)",
     "raw": "JavaScript, React, Vue, TypeScript, REST API, HTML/CSS, Node.js, GraphQL, Redux, Jest, AWS"},
]


# ─────────────────────────────────────────────────────────────────────────────
# STEP 1 & 2: Normalize + Deduplicate
# ─────────────────────────────────────────────────────────────────────────────
def normalize_skills(raw_string):
    """
    Split on commas, lowercase, match multi-word phrases first, then
    single tokens via SKILL_ALIASES. Deduplicate while preserving order.
    Discard tokens not in the alias map.
    """
    tokens = [t.strip().lower() for t in raw_string.split(",")]
    canonical = []
    seen = set()

    for token in tokens:
        temp = token
        matched = False

        # Try multi-word / hyphenated phrases within this token
        for phrase in MULTI_WORD_PHRASES:
            if phrase in temp:
                canon = SKILL_ALIASES[phrase]
                if canon not in seen:
                    canonical.append(canon)
                    seen.add(canon)
                temp = temp.replace(phrase, "").strip()
                matched = True

        if not matched:
            # Single-token lookup
            if temp in SKILL_ALIASES:
                canon = SKILL_ALIASES[temp]
                if canon not in seen:
                    canonical.append(canon)
                    seen.add(canon)
            # else: discard unknown token

    return canonical


# ─────────────────────────────────────────────────────────────────────────────
# STEP 3: Build shared vocabulary
# ─────────────────────────────────────────────────────────────────────────────
def build_vocabulary(resumes):
    all_skills = set()
    for r in resumes:
        all_skills.update(r["skills"])
    return sorted(all_skills)


# ─────────────────────────────────────────────────────────────────────────────
# STEP 4: Compute TF-IDF vectors for resumes
# ─────────────────────────────────────────────────────────────────────────────
def compute_tfidf(resumes, vocab):
    N_docs = len(resumes)

    # Document frequency
    df = {skill: 0 for skill in vocab}
    for r in resumes:
        for skill in r["skills"]:
            df[skill] += 1

    # IDF = ln(10 / df)  — no smoothing
    idf = {skill: math.log(N_docs / df[skill]) for skill in vocab}

    # TF = 1/N  (each skill appears exactly once after dedup)
    for r in resumes:
        N = len(r["skills"])
        skill_set = set(r["skills"])
        r["tfidf"] = [
            (1 / N) * idf[skill] if skill in skill_set else 0.0
            for skill in vocab
        ]

    return idf


# ─────────────────────────────────────────────────────────────────────────────
# STEP 5: Build JD binary vectors over the same vocabulary
# ─────────────────────────────────────────────────────────────────────────────
def build_jd_vectors(jds, vocab):
    for jd in jds:
        jd_skills = set(normalize_skills(jd["raw"]))
        jd["vector"] = [1 if skill in jd_skills else 0 for skill in vocab]


# ─────────────────────────────────────────────────────────────────────────────
# STEP 6: Cosine similarity + ranking
# ─────────────────────────────────────────────────────────────────────────────
def cosine_similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def rank_candidates(resumes, jd, top_n=3):
    scores = [
        (r["name"], cosine_similarity(r["tfidf"], jd["vector"]))
        for r in resumes
    ]
    # Sort: descending score; alphabetical name for ties
    scores.sort(key=lambda x: (-x[1], x[0]))
    return scores[:top_n]


# ─────────────────────────────────────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────────────────────────────────────
def main():
    # Step 1 & 2
    for r in RESUMES:
        r["skills"] = normalize_skills(r["raw"])

    # Step 3
    vocab = build_vocabulary(RESUMES)

    # Step 4
    compute_tfidf(RESUMES, vocab)

    # Step 5
    build_jd_vectors(JDS, vocab)

    # Step 6 + Output
    print()
    for jd in JDS:
        top3 = rank_candidates(RESUMES, jd)
        print(f"{jd['id']} — {jd['label']}")
        result = ", ".join(f"{name}({score:.2f})" for name, score in top3)
        print(result)
        print()


if __name__ == "__main__":
    main()
