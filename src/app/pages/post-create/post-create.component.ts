import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { PostFormComponent } from '../../components/post-form/post-form.component';
import { CreatePost } from '../../models/post.model';
import { PostService } from '../../services/post.service';

@Component({
  selector: 'app-post-create',
  imports: [PostFormComponent, RouterLink],
  templateUrl: './post-create.component.html',
  styleUrl: './post-create.component.css',
})
export class PostCreateComponent {
  private readonly postService = inject(PostService);
  readonly router = inject(Router);

  onCreate(data: CreatePost): void {
    this.postService.create(data).subscribe(() => this.router.navigate(['/posts']));
  }
}
