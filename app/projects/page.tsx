
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, Trash2, FolderOpen, MapPin } from "lucide-react";

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type Project = {
  id: string;
  name: string;
  site: string;
  description: string;
  createdAt: string;
};

const STORAGE_KEY = "fab-engineering-projects";

export default function Projects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [name, setName] = useState("");
  const [site, setSite] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setProjects(JSON.parse(saved));
    } catch {
      setProjects([]);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    }
  }, [projects, loaded]);

  function addProject(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!name.trim()) {
      alert("프로젝트명을 입력해 주세요.");
      return;
    }

    const newProject: Project = {
      id: generateId(),
      name: name.trim(),
      site: site.trim(),
      description: description.trim(),
      createdAt: new Date().toLocaleDateString("ko-KR"),
    };

    setProjects((prev) => [newProject, ...prev]);
    setName("");
    setSite("");
    setDescription("");
  }

  function deleteProject(id: string) {
    if (!confirm("이 프로젝트를 삭제하시겠습니까?")) return;
    setProjects((prev) => prev.filter((project) => project.id !== id));
  }

  return (
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-bold tracking-widest text-fab-accent">
        WORKSPACE
      </p>

      <h1 className="mt-2 text-3xl font-extrabold">프로젝트 관리</h1>

      <p className="mt-2 text-sm text-slate-500">
        FAB 설계 프로젝트를 등록하고 관리합니다.
      </p>

      <div className="mt-7 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-fab-line bg-white p-5">
          <p className="text-sm text-slate-500">등록 프로젝트</p>
          <p className="mt-2 text-3xl font-extrabold text-fab-navy">
            {projects.length}
          </p>
        </div>

        <div className="rounded-2xl border border-fab-line bg-white p-5">
          <p className="text-sm text-slate-500">관리 방식</p>
          <p className="mt-2 text-lg font-bold text-fab-navy">
            브라우저 임시 저장
          </p>
        </div>
      </div>

      <form
        onSubmit={addProject}
        className="mt-7 rounded-2xl border border-fab-line bg-white p-6"
      >
        <div className="mb-5 flex items-center gap-2">
          <Plus size={20} className="text-fab-navy" />
          <h2 className="font-bold text-fab-navy">신규 프로젝트 등록</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold">
              프로젝트명 *
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: FAB 신규 설비 구축"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
              required
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              현장명 / 위치
            </label>
            <input
              value={site}
              onChange={(e) => setSite(e.target.value)}
              placeholder="예: 반도체 FAB A동"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-2 block text-sm font-semibold">
              프로젝트 설명
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="프로젝트 관련 내용을 입력하세요."
              rows={3}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <button
          type="submit"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-fab-navy px-5 py-3 text-sm font-bold text-white hover:opacity-90"
        >
          <Plus size={17} />
          프로젝트 등록
        </button>
      </form>

      <div className="mt-7">
        <h2 className="mb-4 text-lg font-bold">프로젝트 목록</h2>

        {projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <FolderOpen className="mx-auto text-slate-400" size={32} />
            <p className="mt-3 font-semibold text-slate-600">
              등록된 프로젝트가 없습니다.
            </p>
            <p className="mt-1 text-sm text-slate-400">
              위 입력창에서 첫 프로젝트를 등록해 보세요.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((project) => (
              <div
                key={project.id}
                className="rounded-2xl border border-fab-line bg-white p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-fab-navy">
                      {project.name}
                    </h3>

                    {project.site && (
                      <p className="mt-2 flex items-center gap-1 text-sm text-slate-500">
                        <MapPin size={14} />
                        {project.site}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteProject(project.id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="프로젝트 삭제"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>

                {project.description && (
                  <p className="mt-4 whitespace-pre-wrap text-sm text-slate-600">
                    {project.description}
                  </p>
                )}

                <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-400">
                  등록일: {project.createdAt}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="mt-6 text-xs text-slate-400">
        테스트 버전: 프로젝트 정보는 현재 브라우저에 저장됩니다.
        브라우저 데이터 삭제 시 저장 내용도 삭제될 수 있습니다.
      </p>
    </div>
  );
}


