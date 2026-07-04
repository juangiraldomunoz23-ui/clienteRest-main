import { Component, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { CreatePost, Post } from '../../models/post.model';

@Component({
  selector: 'app-post-form',
  imports: [ReactiveFormsModule],
  templateUrl: './post-form.component.html',
  styleUrl: './post-form.component.css',
})
export class PostFormComponent implements OnInit {
  readonly initialData = input<Post | null>(null);
  readonly formSubmit = output<CreatePost>();
  readonly onCancel = output<void>();

  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(90)]],
    body: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
    userId: [1, [Validators.required, Validators.min(1), Validators.max(10)]],
  });

  ngOnInit(): void {
    const data = this.initialData();
    if (data) {
      this.form.patchValue({
        title: data.title,
        body: data.body,
        userId: data.userId,
      });
    }
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.formSubmit.emit(this.form.getRawValue());
  }
}
