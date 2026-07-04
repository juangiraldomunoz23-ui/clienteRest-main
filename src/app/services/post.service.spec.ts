import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';

import { PostService } from './post.service';
import { Post } from '../models/post.model';

describe('PostService', () => {
  let service: PostService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PostService, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(PostService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should update a post and keep the edited content in local state', () => {
    const apiPosts: Post[] = [
      { id: 1, userId: 1, title: 'primer titulo', body: 'primer cuerpo original' },
      { id: 2, userId: 2, title: 'segundo titulo', body: 'segundo cuerpo original' },
    ];

    service.getAll();
    httpMock.expectOne('https://jsonplaceholder.typicode.com/posts').flush(apiPosts);

    service.update(1, {
      title: 'Resumen semanal del equipo',
      body: 'Contenido ajustado para validar la edicion del formulario en la interfaz.',
      userId: 3,
    }).subscribe((updatedPost) => {
      expect(updatedPost.id).toBe(1);
    });

    httpMock.expectOne('https://jsonplaceholder.typicode.com/posts/1').flush({
      id: 1,
      title: 'Resumen semanal del equipo',
      body: 'Contenido ajustado para validar la edicion del formulario en la interfaz.',
      userId: 3,
    });

    expect(service.posts()[0].title).toBe('Resumen semanal del equipo');
    expect(service.posts()[0].body).toContain('Contenido ajustado para validar la edicion');
    expect(service.posts()[0].userId).toBe(3);
    expect(service.selected()?.title).toBe('Resumen semanal del equipo');
  });
});
