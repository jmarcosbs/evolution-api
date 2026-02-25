import { Logger } from '@config/logger.config';
import { BaileysEventMap, MessageUpsertType, WAMessage } from 'baileys';
import { catchError, concatMap, delay, EMPTY, from, retryWhen, Subject, Subscription, take, tap, timeout } from 'rxjs';

type MessageUpsertPayload = BaileysEventMap['messages.upsert'];
type MountProps = {
  onMessageReceive: (payload: MessageUpsertPayload, settings: any) => Promise<void>;
};

export class BaileysMessageProcessor {
  private processorLogs = new Logger('BaileysMessageProcessor');
  private subscription?: Subscription;
  private readonly batchTimeoutMs = 60_000;

  protected messageSubject = new Subject<{
    messages: WAMessage[];
    type: MessageUpsertType;
    requestId?: string;
    settings: any;
  }>();

  mount({ onMessageReceive }: MountProps) {
    // Se já existe subscription, fazer cleanup primeiro
    if (this.subscription && !this.subscription.closed) {
      this.subscription.unsubscribe();
    }

    // Se o Subject foi completado, recriar
    if (this.messageSubject.closed) {
      this.processorLogs.warn('MessageSubject was closed, recreating...');
      this.messageSubject = new Subject<{
        messages: WAMessage[];
        type: MessageUpsertType;
        requestId?: string;
        settings: any;
      }>();
    }

    this.subscription = this.messageSubject
      .pipe(
        concatMap(({ messages, type, requestId, settings }) => {
          const batchSize = messages.length;
          this.processorLogs.log(`Processing batch of ${batchSize} messages (type=${type})`);

          return from(onMessageReceive({ messages, type, requestId }, settings)).pipe(
            timeout(this.batchTimeoutMs),
            retryWhen((errors) =>
              errors.pipe(
                tap((error) => this.processorLogs.warn(`Retrying message batch due to error: ${error.message}`)),
                delay(1000), // 1 segundo de delay
                take(3), // Máximo 3 tentativas
              ),
            ),
            tap(() => {
              this.processorLogs.log(`Batch processed successfully (${batchSize} messages, type=${type})`);
            }),
            catchError((error) => {
              const isTimeout = error?.name === 'TimeoutError';
              const reason = isTimeout ? 'Timeout' : error?.message || error;
              this.processorLogs.error(
                `Batch failed (${batchSize} messages, type=${type}). Reason: ${reason}`,
              );
              return EMPTY;
            }),
          );
        }),
      )
      .subscribe({
        error: (error) => {
          this.processorLogs.error(`Message stream error: ${error}`);
        },
      });
  }

  processMessage(payload: MessageUpsertPayload, settings: any) {
    const { messages, type, requestId } = payload;
    this.messageSubject.next({ messages, type, requestId, settings });
  }

  onDestroy() {
    this.subscription?.unsubscribe();
    this.messageSubject.complete();
  }
}
