import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import type { ProjetClosFil, ProjetFil, ProjetResponse } from '../../../core/api/api-models';
import { apiErrorMessage } from '../../../core/auth/child-auth.service';
import { ChildProjetService } from '../data-access/child-projet.service';

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

/**
 * Bloc fil Projet sous la mission (LEARN-73).
 * Affiche uniquement visible / offer / open / closed renvoyés par l'API.
 */
@Component({
  selector: 'app-home-projet',
  imports: [FormsModule],
  templateUrl: './home-projet.component.html',
  styleUrl: './home-projet.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeProjetComponent {
  private readonly api = inject(ChildProjetService);

  readonly projet = input.required<ProjetResponse | null>();
  readonly loading = input(false);

  protected readonly draft = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly dictating = signal(false);

  private recognition: SpeechRecognitionLike | null = null;

  protected readonly open = computed(() => this.projet()?.open ?? null);
  protected readonly closed = computed(() => this.projet()?.closed ?? []);
  protected readonly showBlock = computed(() => this.projet()?.visible === true);
  protected readonly showOffer = computed(
    () => this.showBlock() && this.projet()?.offer === true && this.open() == null,
  );

  protected readonly canDictate = typeof window !== 'undefined' && this.speechCtor() != null;

  protected imageSrc(raw: string): string {
    return raw.startsWith('data:') ? raw : `data:image/webp;base64,${raw}`;
  }

  protected actions(open: ProjetFil): { label: string; text: string }[] {
    const attendu = open.attendu ?? '';
    if (attendu === 'oui-non') {
      return [
        { label: 'Oui', text: 'oui' },
        { label: 'Non', text: 'non' },
      ];
    }
    if (attendu === 'terminer-revenir') {
      return [
        { label: 'Terminer', text: 'terminer' },
        { label: 'Revenir', text: 'revenir' },
      ];
    }
    if (attendu === 'creer-passer') {
      return [
        { label: 'Créer', text: 'creer' },
        { label: 'Passer', text: 'passer' },
      ];
    }
    if (attendu === 'ok') {
      return [{ label: 'OK', text: 'ok' }];
    }
    const buttons: { label: string; text: string }[] = [];
    if (attendu === 'choix') {
      for (const option of open.options ?? []) {
        buttons.push({ label: option, text: option });
      }
    }
    if ((open.choices?.length ?? 0) > 0 && (open.step === 'preciser' || open.step === 'choix')) {
      buttons.push({ label: 'Valider', text: 'valider' });
    }
    return buttons;
  }

  protected showTextField(open: ProjetFil): boolean {
    const attendu = open.attendu ?? '';
    return attendu === 'libre' || attendu === 'choix';
  }

  protected start(): void {
    this.run(() => this.api.create());
  }

  protected sendText(): void {
    const text = this.draft().trim();
    if (text.length === 0) {
      return;
    }
    this.run(() => this.api.answer({ text }), () => this.draft.set(''));
  }

  protected sendButton(text: string): void {
    this.run(() => this.api.answer({ text }), () => this.draft.set(''));
  }

  protected startDictation(): void {
    const Ctor = this.speechCtor();
    if (Ctor == null || this.dictating()) {
      return;
    }
    const recognition = new Ctor() as SpeechRecognitionLike;
    recognition.lang = 'fr-FR';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const piece = event.results[0]?.[0]?.transcript ?? '';
      if (piece) {
        const current = this.draft().trim();
        this.draft.set(current ? `${current} ${piece}` : piece);
      }
    };
    recognition.onerror = () => this.dictating.set(false);
    recognition.onend = () => this.dictating.set(false);
    this.recognition = recognition;
    this.dictating.set(true);
    recognition.start();
  }

  protected stopDictation(): void {
    this.recognition?.stop();
    this.dictating.set(false);
  }

  protected stateLabel(item: ProjetClosFil): string {
    return item.state ?? '';
  }

  private run(call: () => ReturnType<ChildProjetService['create']>, onOk?: () => void): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    call().subscribe({
      next: () => {
        this.busy.set(false);
        onOk?.();
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(err, 'Impossible de continuer le projet.'));
      },
    });
  }

  private speechCtor(): (new () => SpeechRecognitionLike) | null {
    const w = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
  }
}
