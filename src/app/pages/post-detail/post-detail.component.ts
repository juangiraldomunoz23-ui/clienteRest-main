import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Comment } from '../../models/post.model';
import { PostService } from '../../services/post.service';

@Component({
  selector: 'app-post-detail',
  imports: [RouterLink],
  templateUrl: './post-detail.component.html',
  styleUrl: './post-detail.component.css',
})
export class PostDetailComponent implements OnInit {
  readonly id = input.required<string>();

  readonly service = inject(PostService);
  readonly comments = signal<Comment[]>([]);

  ngOnInit(): void {
    const postId = Number(this.id());
    this.service.getById(postId);
    this.service.getComments(postId).subscribe((comments) => this.comments.set(comments));
  }
}
