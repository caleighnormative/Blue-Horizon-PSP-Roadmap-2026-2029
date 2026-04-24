import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigationGuard } from 'next-navigation-guard';
import { useId } from 'react';
import {
  FieldValues,
  FormProvider,
  SubmitHandler,
  useForm,
  UseFormProps,
  UseFormReturn,
} from 'react-hook-form';
import { z } from 'zod';

type UseZodForm<TInput extends FieldValues> = UseFormReturn<TInput> & {
  /**
   * A unique ID for this form.
   */
  id: string;
};

export function useZodForm<TSchema extends z.ZodType>(
  props: Omit<UseFormProps<z.infer<TSchema> & FieldValues>, 'resolver'> & {
    schema: TSchema;
    navigationGuardEnabled?: boolean; // Useful if your form is in a dialog, or you don't require the functionality
    navigationGuardMessage?: string;
  },
) {
  const id = useId();

  const form = useForm<z.infer<TSchema> & FieldValues>({
    ...props,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(props.schema as any, undefined, {
      // This makes it so we can use `.transform()`s on the schema without same transform getting applied again when it reaches the server
      raw: true,
    }),
  });

  useNavigationGuard({
    enabled: props.navigationGuardEnabled !== false && form.formState.isDirty,
    confirm: () =>
      globalThis.confirm(
        props.navigationGuardMessage ??
          'You have unsaved changes that will be lost.',
      ),
  });

  return { ...form, id } as UseZodForm<z.infer<TSchema> & FieldValues>;
}

export function Form<TInput extends FieldValues>(
  props: Omit<React.ComponentProps<'form'>, 'onSubmit' | 'id'> & {
    handleSubmit: SubmitHandler<TInput>;
    form: UseZodForm<TInput>;
  },
) {
  const { handleSubmit, form, ...passThrough }: typeof props = props;
  return (
    <FormProvider {...form}>
      <form
        {...passThrough}
        id={form.id}
        onSubmit={(event) => {
          form.handleSubmit(async (values) => {
            try {
              await handleSubmit(values);
            } catch (cause) {
              form.setError('root.server', {
                message: (cause as Error)?.message ?? 'Unknown error',
                type: 'server',
              });
            }
          })(event);
        }}
      />
    </FormProvider>
  );
}
