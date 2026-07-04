import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { EMPTY, Observable, catchError, map, tap } from 'rxjs';

import { environment } from '../../environments/environment';
import { Comment, CreatePost, Post, UpdatePost } from '../models/post.model';

@Injectable({ providedIn: 'root' })
export class PostService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/posts`;

  private readonly _posts = signal<Post[]>([]);
  private readonly _selectedPost = signal<Post | null>(null);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _searchTerm = signal('');
  private readonly _activeUserId = signal<number | null>(null);
  
  private readonly titlePrefixes = [
    'Plan de trabajo',
    'Actualización de producto',
    'Resumen ejecutivo',
    'Informe de avance',
    'Guía operativa',
    'Estrategia editorial',
    'Revisión interna',
    'Propuesta del equipo',
    'Bitácora del proyecto',
    'Nota de coordinación',
  ];
  private readonly bodyIntros = [
    'Este documento sintetiza las decisiones clave del frente operativo y deja claro el siguiente paso recomendado para el equipo.',
    'Se consolida el contexto necesario para ejecutar la tarea con menos fricción, mejor criterio y una expectativa de resultado bien definida.',
    'La publicación resume hallazgos, prioridades y acciones sugeridas para mantener el trabajo alineado con los objetivos del área.',
    'Aquí se organiza la información relevante para que la lectura sea rápida, útil y accionable desde el primer vistazo.',
  ];
  private readonly commentOpeners = [
    'Buen punto.',
    'Conviene revisarlo con detalle.',
    'La idea va en buena dirección.',
    'Esto puede mejorar bastante el flujo.',
    'Hay una oportunidad clara de ajuste.',
  ];

  readonly posts = this._posts.asReadonly();
  readonly selected = this._selectedPost.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly searchTerm = this._searchTerm.asReadonly();
  readonly activeUserId = this._activeUserId.asReadonly();

  readonly postCount = computed(() => this._posts().length);
  readonly userCount = computed(() => new Set(this._posts().map((post) => post.userId)).size);
  
  readonly filteredPosts = computed(() => {
    const term = this._searchTerm().trim().toLowerCase();
    const activeUserId = this._activeUserId();

    return this._posts().filter((post) => {
      const matchesSearch =
        !term ||
        post.title.toLowerCase().includes(term) ||
        post.body.toLowerCase().includes(term) ||
        `${post.id}`.includes(term);
      const matchesUser = activeUserId === null || post.userId === activeUserId;

      return matchesSearch && matchesUser;
    });
  });
  
  readonly filteredCount = computed(() => this.filteredPosts().length);
  readonly featuredPost = computed(() => this.filteredPosts()[0] ?? this._posts()[0] ?? null);
  readonly userOptions = computed(() =>
    Array.from(new Set(this._posts().map((post) => post.userId))).sort((a, b) => a - b),
  );
  readonly postsByUser = computed(() => {
    const groups = new Map<number, Post[]>();

    for (const post of this._posts()) {
      const list = groups.get(post.userId) ?? [];
      list.push(post);
      groups.set(post.userId, list);
    }

    return groups;
  });

  private readonly logEffect = effect(() => {
    const count = this.postCount();
    const error = this._error();

    if (error) {
      console.error('[PostService] Error:', error);
      return;
    }

    console.info(`[PostService] ${count} posts disponibles`);
  });

  getAll(): void {
    this._loading.set(true);
    this._error.set(null);

    this.http
      .get<Post[]>(this.apiUrl)
      .pipe(
        tap((posts) => {
          this._posts.set(posts.map((post) => this.localizePost(post)));
          this._loading.set(false);
        }),
        catchError((error: Error) => {
          this._error.set(error.message ?? 'No fue posible cargar los posts.');
          this._loading.set(false);
          return EMPTY;
        }),
      )
      .subscribe();
  }

  getById(id: number): void {
    this._loading.set(true);
    this._error.set(null);

    this.http
      .get<Post>(`${this.apiUrl}/${id}`)
      .pipe(
        tap((post) => {
          this._selectedPost.set(this.localizePost(post));
          this._loading.set(false);
        }),
        catchError(() => {
          this._error.set(`No fue posible cargar el post ${id}.`);
          this._loading.set(false);
          return EMPTY;
        }),
      )
      .subscribe();
  }

  create(data: CreatePost): Observable<Post> {
    this._loading.set(true);
    this._error.set(null);

    return this.http.post<Post>(this.apiUrl, data).pipe(
      tap((createdPost) => {
        // MEJORA: Obtenemos el ID más alto actual de manera limpia
        const currentPosts = this._posts();
        const maxId = currentPosts.length > 0 ? Math.max(...currentPosts.map(p => p.id)) : 100;
        
        const rawPost: Post = {
          ...createdPost,
          ...data,
          id: maxId + 1,
        };

        // CORRECCIÓN CLAVE: Aplicar 'localizePost' para inyectarle los pre-fijos del diseño
        const localPost = this.localizePost(rawPost);

        // Agrega la nueva publicación de inmediato arriba en la memoria
        this._posts.update((posts) => [localPost, ...posts]);
        this._selectedPost.set(localPost);
        this._loading.set(false);
      }),
      catchError(() => {
        this._error.set('No fue posible crear el post.');
        this._loading.set(false);
        return EMPTY;
      }),
    );
  }

  update(id: number, data: CreatePost): Observable<Post> {
    this._loading.set(true);
    this._error.set(null);

    return this.http.put<Post>(`${this.apiUrl}/${id}`, data).pipe(
      tap((updated) => {
        const mergedPost = this.localizePost({ ...updated, ...data, id });
        this._posts.update((posts) => posts.map((post) => (post.id === id ? mergedPost : post)));
        this._selectedPost.set(mergedPost);
        this._loading.set(false);
      }),
      catchError(() => {
        this._error.set(`No fue posible actualizar el post ${id}.`);
        this._loading.set(false);
        return EMPTY;
      }),
    );
  }

  patch(id: number, data: UpdatePost): Observable<Post> {
    this._loading.set(true);
    this._error.set(null);

    return this.http.patch<Post>(`${this.apiUrl}/${id}`, data).pipe(
      tap((updated) => {
        const currentPost = this._posts().find((post) => post.id === id) ?? this._selectedPost();
        const mergedPost = this.localizePost({ ...currentPost, ...updated, ...data, id } as Post);

        this._posts.update((posts) => posts.map((post) => (post.id === id ? mergedPost : post)));
        if (this._selectedPost()?.id === id) {
          this._selectedPost.set(mergedPost);
        }
        this._loading.set(false);
      }),
      catchError(() => {
        this._error.set(`No fue posible actualizar parcialmente el post ${id}.`);
        this._loading.set(false);
        return EMPTY;
      }),
    );
  }

  delete(id: number): Observable<void> {
    this._loading.set(true);
    this._error.set(null);

    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(
      tap(() => {
        this._posts.update((posts) => posts.filter((post) => post.id !== id));
        if (this._selectedPost()?.id === id) {
          this._selectedPost.set(null);
        }
        this._loading.set(false);
      }),
      catchError(() => {
        this._error.set(`No fue posible eliminar el post ${id}.`);
        this._loading.set(false);
        return EMPTY;
      }),
    );
  }

  getComments(postId: number): Observable<Comment[]> {
    return this.http.get<Comment[]>(`${this.apiUrl}/${postId}/comments`).pipe(
      map((comments) => comments.map((comment) => this.localizeComment(comment))),
      catchError(() => {
        this._error.set(`No fue posible cargar los comentarios del post ${postId}.`);
        return EMPTY;
      }),
    );
  }

  setSearch(term: string): void {
    this._searchTerm.set(term);
  }

  setActiveUser(userId: number | null): void {
    this._activeUserId.set(userId);
  }

  clearSelected(): void {
    this._selectedPost.set(null);
  }

  clearError(): void {
    this._error.set(null);
  }

  private localizePost(post: Post): Post {
    const prefix = this.titlePrefixes[(post.id - 1) % this.titlePrefixes.length];
    const intro = this.bodyIntros[(post.id - 1) % this.bodyIntros.length];
    const normalizedTitle = this.toSentenceCase(post.title);
    const normalizedBody = this.toSentenceCase(post.body);

    return {
      ...post,
      title: post.title.includes(':') ? post.title : `${prefix}: ${normalizedTitle}`,
      body: post.body.includes(intro) ? post.body : `${intro} ${normalizedBody} Se mantiene un enfoque práctico, con prioridades visibles y una redacción natural para lectura diaria.`,
    };
  }

  private localizeComment(comment: Comment): Comment {
    const opener = this.commentOpeners[(comment.id - 1) % this.commentOpeners.length];

    return {
      ...comment,
      name: `Comentario de seguimiento ${comment.id}`,
      body: `${opener} ${this.toSentenceCase(comment.body)} Conviene dejar esta observación registrada para la siguiente iteración.`,
      email: `equipo${comment.postId}@organizacion.com`,
    };
  }

  private toSentenceCase(value: string): string {
    const normalized = value.replace(/\s+/g, ' ').trim();
    if (!normalized) {
      return normalized;
    }

    const lower = normalized.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }
}